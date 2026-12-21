"""Local end-to-end QA: run only against a disposable volunteer-qa SQLite database."""
import os, sqlite3, tempfile, time, json, re, html
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

DB=os.environ["VOLUNTEER_QA_DB"]
assert DB.startswith("/tmp/volunteer-qa-"), "Disposable QA database only"
BASE=os.environ.get("VOLUNTEER_QA_BASE", "http://localhost:3000")
assert urlparse(BASE).hostname in ("localhost", "127.0.0.1"), "Loopback QA only"
PASSWORD="QA-only-password-123!"

def row(q, args=()):
    with sqlite3.connect(DB) as c:
        return c.execute(q,args).fetchone()

def poll(q,args=()):
    for _ in range(50):
        value=row(q,args)
        if value: return value
        time.sleep(.2)
    raise AssertionError(q)

def login(ctx,email):
    r=ctx.request.post(BASE+"/api/auth/sign-in/email",data={"email":email,"password":PASSWORD},headers={"Origin":BASE})
    assert r.ok, (email,r.status,r.text())

def set_fields(scope, data):
    for k,v in data.items(): scope.locator('[name="'+k+'"]').fill(str(v))

def form_with(scope,name):
    return scope.locator('form:has([name="'+name+'"])').first

def submit(scope,label):
    scope.get_by_role("button",name=label,exact=True).click()

def admin_list(page):
    page.goto(BASE+"/admin/voluntari")
    page.get_by_role("heading",name="Lista voluntarilor").wait_for()

def invite_form(page):
    admin_list(page)
    assert page.locator('input[name="hostAddress"]').count()==0
    page.get_by_role("link",name="+ Adaugă voluntar",exact=True).click()
    page.get_by_role("heading",name="Adaugă voluntar",exact=True).wait_for()
    page.get_by_text("Datele asociației, coordonator și mod TEST",exact=True).click()
    return form_with(page,"email")

def admin_profile(page, volunteer, tab):
    page.goto(BASE+f"/admin/voluntari?voluntar={volunteer}&tab={tab}")
    page.locator("main nav[aria-label='Secțiuni dosar']").wait_for()

today=datetime.now(ZoneInfo("Europe/Bucharest")).date().isoformat()
end=(datetime.now(ZoneInfo("Europe/Bucharest")).date()+timedelta(days=4)).isoformat()
MAIL=os.environ["VOLUNTEER_QA_MAIL"]

def mails():
    return [json.loads(line) for line in Path(MAIL).read_text().splitlines()] if Path(MAIL).exists() else []

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
    ac=browser.new_context()
    vc=browser.new_context()
    vc.add_init_script('localStorage.setItem("cookie_consent", "minimal")')
    bc=browser.new_context()
    anon=browser.new_context()
    login(ac,"admin@example.test")
    login(bc,"volunteer-b@example.test")
    a=ac.new_page()
    v=vc.new_page()
    admin_list(a)
    a.get_by_role("heading",name="Voluntari",exact=True).wait_for()
    if row("SELECT id FROM Volunteer WHERE id='legacy-qa'"):
        a.get_by_role("link",name="Pregătește invitația: Invitație veche sintetică",exact=True).click()
        a.get_by_role("heading",name="Pregătește invitația",exact=True).wait_for()
        assert a.locator('input[name="existingVolunteerId"]').input_value()=="legacy-qa"
        assert a.get_by_role("button",name="Trimite invitația",exact=True).count()==1
    a.set_viewport_size({"width":390,"height":844})
    admin_list(a)
    assert a.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert a.get_by_role("link",name="+ Adaugă voluntar").is_visible()
    a.set_viewport_size({"width":1280,"height":850})
    v.goto(BASE+"/voluntariat/inregistrare")
    assert "Bine ai venit" in v.locator("main").inner_text()
    for name,email,ctx in [("Voluntar Sintetic A","volunteer-a@example.test",vc),("Voluntar Sintetic B","volunteer-b@example.test",bc)]:
        form=invite_form(a)
        set_fields(form,{"name":name,"email":email,"startDate":today,"endDate":end,"schedule":"2 h/zi","coordinator":"Coordonator Test","coordinatorContact":"test@example.test","hostName":"Asociație Test","hostCui":"1234567","hostAddress":"Strada de test nr. 1"})
        form.locator('[name="hostSigned"]').check()
        if ctx==vc: form.locator('[name="testMode"]').check()
        submit(form,"Trimite invitația de test" if ctx==vc else "Trimite invitația")
        vid=poll("SELECT id FROM Volunteer WHERE email=?",(email,))[0]
        poll("SELECT volunteerId FROM VolunteerInvitation WHERE volunteerId=? AND status='SENT'",(vid,))
        message=next(m for m in mails() if m["to"]==email and "Invitația" in m["subject"])
        assert "/voluntariat/inregistrare" in message["html"]
        assert row("SELECT status,userId FROM Volunteer WHERE id=?",(vid,))==("INVITED",None)
        a.wait_for_url("**/admin/voluntari?voluntar=**&invitatie=trimisa",timeout=30000)
        a.get_by_role("status").get_by_text("Invitația a fost acceptată pentru livrare.",exact=False).wait_for()
        assert ac.request.get(BASE+"/api/voluntariat/document/"+vid+"?kind=contract").status==200
        assert anon.request.get(BASE+"/api/voluntariat/document/"+vid+"?kind=contract").status==404
        if ctx==vc:
            v.goto(BASE+"/voluntariat/inregistrare")
            v.get_by_role("link",name="Creează cont de voluntar").click()
            v.wait_for_url("**/register?portal=volunteer",timeout=30000)
            # Exercise the direct email/account landing with hydration settled before filling.
            v.reload(wait_until="networkidle")
            v.locator('fieldset:not([disabled])').wait_for()
            set_fields(v,{"firstName":"Voluntar","lastName":"Sintetic A","email":email,"password":PASSWORD,"confirmPassword":PASSWORD})
            for _ in range(10):
                if v.get_by_role("checkbox").get_attribute("aria-checked")=="true": break
                v.get_by_role("checkbox").click()
                v.wait_for_timeout(300)
            assert v.get_by_role("checkbox").get_attribute("aria-checked")=="true"
            submit(v,"Creează cont")
            v.wait_for_url("**/verify-email?**",timeout=30000)
            verification=next(m for m in mails() if m["to"]==email and "Confirmă adresa" in m["subject"])
            link=html.unescape(re.search(r'href="([^"]+)"',verification["html"]).group(1))
            v.goto(link)
            v.wait_for_url("**/voluntariat/inregistrare",timeout=30000)
            if "Bine ai venit" in v.locator("main").inner_text():
                login(ctx,email)
                v.reload()
        else:
            p=ctx.new_page()
            p.goto(BASE+"/voluntariat/inregistrare")
        page=v if ctx==vc else p
        page.get_by_role("heading",name="Contractul tău de voluntariat (TEST)" if ctx==vc else "Proiectul tău de contract",exact=True).wait_for()
        assert ctx.request.get(BASE+"/api/voluntariat/document/"+vid+"?kind=contract").status==200
        form=form_with(page,"signer")
        set_fields(form,{"signer":name,**({} if ctx==vc else {"identification":"Domiciliu QA"})})
        for checkbox in ["signed","adult","instructed"]: form.locator('[name="'+checkbox+'"]').check()
        submit(form,"Semnează și finalizează testul" if ctx==vc else "Confirmă proiectul")
        poll("SELECT volunteerId FROM VolunteerAgreement WHERE volunteerId=? AND acceptanceHash IS NOT NULL",(vid,))
        if ctx==vc:
            poll("SELECT id FROM Volunteer WHERE id=? AND status='ACTIVE'",(vid,))
            page.wait_for_url("**/voluntariat",timeout=30000)
        else:
            assert row("SELECT status,userId,signedConfirmedAt FROM Volunteer WHERE id=?",(vid,))==("INVITED",None,None)
            page.get_by_role("heading",name="Așteaptă validarea contractului").wait_for()
        a.reload()
    va=poll("SELECT id FROM Volunteer WHERE email='volunteer-a@example.test'")[0]
    vb=poll("SELECT id FROM Volunteer WHERE email='volunteer-b@example.test'")[0]
    v.goto(BASE+"/voluntariat")
    v.set_viewport_size({"width":390,"height":844})
    assert v.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert v.get_by_role("link",name="Trimite o scrisoare",exact=False).is_visible()
    assert v.locator('input[name="cui"]').count()==0
    v.get_by_role("link",name="Trimite o scrisoare",exact=False).click()
    v.get_by_text("Nu ai încă o instituție confirmată.",exact=False).wait_for()
    v.get_by_role("link",name="Adaugă o instituție",exact=True).click()
    v.get_by_role("heading",name="Adaugă instituție contactată").wait_for()
    assert bc.request.get(BASE+"/api/voluntariat/document/"+va+"?kind=contract").status==404
    assert vc.request.get(BASE+"/api/voluntariat/document/"+vb+"?kind=contract").status==404
    form=form_with(v,"cui")
    set_fields(form,{"name":"Centru Sintetic","cui":"9876543","county":"Vrancea","city":"Adjud","contactName":"Reprezentant Sintetic","contactEmail":"center@example.test","contactPhone":"0000000000","notes":"Contact QA"})
    submit(form,"Salvează contact")
    oid=poll("SELECT id FROM VolunteerOutreach WHERE volunteerId=?",(va,))[0]
    v.wait_for_url("**/voluntariat?actiune=institutii",timeout=30000)
    contact=v.locator("details").filter(has_text="Centru Sintetic")
    contact.locator("summary").click()
    form=form_with(contact,"status")
    form.locator('[name="status"]').select_option("CONFIRMED")
    submit(form,"Salvează stadiul")
    poll("SELECT id FROM VolunteerOutreach WHERE id=? AND contactStatus='CONFIRMED'",(oid,))
    v.reload();contact=v.locator("details").filter(has_text="Centru Sintetic");contact.locator("summary").click()
    contact.get_by_role("link",name="Trimite o scrisoare pentru verificare").click()
    v.wait_for_url("**/voluntariat?actiune=scrisoare&institutie=**",timeout=30000)
    contact=v.locator("details").filter(has_text="Centru Sintetic")
    path=Path(tempfile.gettempdir())/"volunteer-qa-letter.jpg"
    im=Image.new("RGB",(800,500),"white");ImageDraw.Draw(im).text((40,60),"SCRISOARE SINTETICA DE TEST - fara date reale",fill="black");im.save(path)
    form=form_with(contact,"image")
    set_fields(form,{"childAlias":"Copil Test","childAge":10,"story":"Scrisoare de test fără date reale.","wishList":"Carte, puzzle","authorization":"Confirmare QA"})
    form.locator('[name="image"]').set_input_files(str(path))
    form.locator('[name="redacted"]').check();form.locator('[name="authorized"]').check()
    submit(form,"Trimite privat către echipă")
    lid=poll("SELECT id FROM VolunteerLetterIntake WHERE outreachId=?",(oid,))[0]
    media=BASE+"/api/voluntariat/media/"+lid
    for context,status in [(anon,404),(bc,404),(vc,200),(ac,200)]:
        assert context.request.get(media).status==status, (status, context.request.get(media).status)
    b=bc.new_page();b.goto(BASE+"/voluntariat");assert "Centru Sintetic" not in b.locator("main").inner_text()
    v.goto(BASE+"/voluntariat")
    v.get_by_role("link",name="Adaugă pontaj",exact=False).click()
    v.get_by_role("heading",name="Adaugă pontaj").wait_for()
    form=form_with(v,"minutes");set_fields(form,{"day":today,"minutes":90,"activity":"Contact și scrisoare sintetică."});submit(form,"Trimite pontajul")
    logid=poll("SELECT id FROM VolunteerWorkLog WHERE volunteerId=?",(va,))[0]
    admin_profile(a,va,"activitate")
    outreach=a.locator("details").filter(has_text="Centru Sintetic");outreach.locator("summary").click()
    assert outreach.get_by_role("button",name="Importă în moderare (nu publică)").count()==0
    approval=outreach.locator('form:has(input[name="status"][value="APPROVED"])')
    approval.locator('[name="verified"]').check();submit(approval,"Aprobă instituția")
    poll("SELECT outreachId FROM VolunteerInstitutionReview WHERE outreachId=? AND status='APPROVED'",(oid,))
    admin_profile(a,va,"activitate")
    outreach=a.locator("details").filter(has_text="Centru Sintetic");outreach.locator("summary").click()
    assert outreach.get_by_role("button",name="Înregistrează instituția verificată").count()==0
    assert outreach.get_by_role("button",name="Importă în moderare (nu publică)").count()==0
    form=outreach.locator('form').filter(has_text="Aprobă scrisoarea (TEST)")
    form.locator('[name="verified"]').check();submit(form,"Aprobă scrisoarea (TEST)")
    poll("SELECT id FROM VolunteerLetterIntake WHERE id=? AND status='APPROVED'",(lid,))
    assert row("SELECT scrisoareId FROM VolunteerLetterIntake WHERE id=?",(lid,))[0] is None
    assert row("SELECT id FROM Institution WHERE cui='9876543'") is None
    assert anon.request.get(media).status==404
    admin_list(a)
    a.get_by_role("link",name="Vezi activitatea: Voluntar Sintetic A",exact=True).click()
    a.get_by_role("link",name="Pontaj (1)",exact=True).click()
    form=form_with(a,"status")
    form.locator('[name="status"]').select_option("APPROVED");submit(form,"Salvează decizia")
    poll("SELECT id FROM VolunteerWorkLog WHERE id=? AND status='APPROVED'",(logid,))
    a.get_by_role("link",name="Documente și acces",exact=True).click()
    submit(a,"Încheie activitatea și blochează accesul la dosare")
    poll("SELECT id FROM Volunteer WHERE id=? AND status='COMPLETED'",(va,))
    assert vc.request.get(media).status==404
    admin_profile(a,va,"documente")
    assert a.get_by_role("button",name="Înregistrează și generează certificatul + raport").count()==0
    assert row("SELECT id FROM VolunteerCertificate WHERE volunteerId=?",(va,)) is None
    # Provider failure is visible, durable and can be retried after the cooldown.
    form=invite_form(a)
    set_fields(form,{"name":"Voluntar Test Email","email":"failure@example.test","startDate":today,"endDate":end,"schedule":"Test 1 h","coordinator":"Coordonator Test","coordinatorContact":"test@example.test","hostName":"Asociație Test","hostCui":"1234567","hostAddress":"Strada de test nr. 1"})
    form.locator('[name="hostSigned"]').check();form.locator('[name="testMode"]').check()
    submit(form,"Trimite invitația de test")
    failure=poll("SELECT volunteerId FROM VolunteerInvitation WHERE status='FAILED'")[0]
    a.wait_for_url("**/admin/voluntari?voluntar=**&invitatie=esuata",timeout=30000)
    a.get_by_role("alert").get_by_text("Oferta a fost salvată",exact=False).wait_for()
    with sqlite3.connect(DB) as c:
        c.execute("UPDATE VolunteerInvitation SET attemptedAt=NULL WHERE volunteerId=?",(failure,))
    admin_list(a)
    a.get_by_role("link",name="Deschide invitația: Voluntar Test Email",exact=True).click()
    submit(a,"Retrimite invitația")
    poll("SELECT volunteerId FROM VolunteerInvitation WHERE volunteerId=? AND status='SENT'",(failure,))
    print("PASS: invitation provider call and retry, signup and email verification, snapshot acceptance, automatic TEST activation, real-mode access blocked pending valid signatures, private intake isolation, institution/letter/pontage approvals, public data and official certificate blocked in TEST, access revocation.")
    browser.close()
