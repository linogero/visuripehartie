"""Local end-to-end QA: run only against a disposable volunteer-qa SQLite database."""
import os, sqlite3, tempfile, time
from pathlib import Path
from datetime import date, timedelta
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

DB=os.environ["VOLUNTEER_QA_DB"]
assert DB.startswith("/tmp/volunteer-qa-"), "Disposable QA database only"
BASE="http://localhost:3000"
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

today=date.today().isoformat()
end=(date.today()+timedelta(days=4)).isoformat()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
    ac=browser.new_context()
    vc=browser.new_context()
    bc=browser.new_context()
    anon=browser.new_context()
    login(ac,"admin@example.test")
    login(vc,"volunteer-a@example.test")
    login(bc,"volunteer-b@example.test")
    a=ac.new_page()
    v=vc.new_page()
    a.goto(BASE+"/admin/voluntari")
    a.get_by_role("heading",name="Voluntari",exact=True).wait_for()
    v.goto(BASE+"/voluntariat")
    assert "nu are încă acces" in v.locator("main").inner_text()
    for name,email in [("Voluntar Sintetic A","volunteer-a@example.test"),("Voluntar Sintetic B","volunteer-b@example.test")]:
        form=form_with(a,"email")
        set_fields(form,{"name":name,"email":email})
        submit(form,"Adaugă în registru")
        vid=poll("SELECT id FROM Volunteer WHERE email=?",(email,))[0]
        a.reload()
        p=a.locator("details").filter(has_text=name).first
        p.locator("summary").first.click()
        form=form_with(p,"contractNumber")
        set_fields(form,{"identification":"Identificare QA","contractNumber":"QA-"+name[-1],"contractDate":today,"startDate":today,"endDate":end,"coordinator":"Coordonator Test","representative":"Reprezentant Test","hostName":"Asociație Test","hostCui":"1234567","hostAddress":"Sediu Test"})
        submit(form,"Salvează datele contractului")
        poll("SELECT id FROM Volunteer WHERE id=? AND contractNumber IS NOT NULL",(vid,))
        a.reload()
        p=a.locator("details").filter(has_text=name).first
        p.locator("summary").first.click()
        assert ac.request.get(BASE+"/api/voluntariat/document/"+vid+"?kind=contract").status==200
        assert anon.request.get(BASE+"/api/voluntariat/document/"+vid+"?kind=contract").status==404
        form=form_with(p,"signed");form.locator('[name="signed"]').check();submit(form,"Activează accesul")
        poll("SELECT id FROM Volunteer WHERE id=? AND status='ACTIVE'",(vid,))
        a.reload()
    va=poll("SELECT id FROM Volunteer WHERE email='volunteer-a@example.test'")[0]
    vb=poll("SELECT id FROM Volunteer WHERE email='volunteer-b@example.test'")[0]
    v.reload()
    v.get_by_role("heading",name="Adaugă instituție contactată").wait_for()
    assert bc.request.get(BASE+"/api/voluntariat/document/"+va+"?kind=contract").status==404
    assert vc.request.get(BASE+"/api/voluntariat/document/"+vb+"?kind=contract").status==404
    form=form_with(v,"cui")
    set_fields(form,{"name":"Centru Sintetic","cui":"9876543","county":"Vrancea","city":"Adjud","contactName":"Reprezentant Sintetic","contactEmail":"center@example.test","contactPhone":"0000000000","notes":"Contact QA"})
    submit(form,"Salvează contact")
    oid=poll("SELECT id FROM VolunteerOutreach WHERE volunteerId=?",(va,))[0]
    v.reload()
    contact=v.locator("details").filter(has_text="Centru Sintetic")
    contact.locator("summary").click()
    form=form_with(contact,"status")
    form.locator('[name="status"]').select_option("CONFIRMED")
    submit(form,"Actualizează")
    poll("SELECT id FROM VolunteerOutreach WHERE id=? AND contactStatus='CONFIRMED'",(oid,))
    v.reload();contact=v.locator("details").filter(has_text="Centru Sintetic");contact.locator("summary").click()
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
    form=form_with(v,"minutes");set_fields(form,{"day":today,"minutes":90,"activity":"Contact și scrisoare sintetică."});submit(form,"Trimite pontajul")
    logid=poll("SELECT id FROM VolunteerWorkLog WHERE volunteerId=?",(va,))[0]
    a.reload();p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    outreach=p.locator("details").filter(has_text="Centru Sintetic");outreach.locator("summary").click()
    form=form_with(outreach,"legalName");set_fields(form,{"legalName":"Centru Sintetic","publicName":"Centru Sintetic","address":"Sediu QA","representativeRole":"Coordonator QA"});form.locator('[name="verified"]').check();submit(form,"Înregistrează instituția verificată")
    iid=poll("SELECT id FROM Institution WHERE cui='9876543' AND verified=1")[0]
    a.reload();p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    outreach=p.locator("details").filter(has_text="Centru Sintetic");outreach.locator("summary").click()
    form=form_with(outreach,"institutionId");form.locator('[name="institutionId"]').select_option(iid);form.locator('[name="verified"]').check();submit(form,"Importă în moderare (nu publică)")
    sid=poll("SELECT scrisoareId FROM VolunteerLetterIntake WHERE id=? AND status='IMPORTED'",(lid,))[0]
    assert row("SELECT moderationStatus FROM Scrisoare WHERE id=?",(sid,))[0]=="pending_review"
    assert anon.request.get(media).status==404
    a.goto(BASE+"/admin/voluntari");p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    form=form_with(p,"status")
    # Nested outreach details are closed; log review is visible.
    form=p.locator('form:has(select[name="status"])').last
    form.locator('[name="status"]').select_option("APPROVED");submit(form,"Salvează decizia")
    poll("SELECT id FROM VolunteerWorkLog WHERE id=? AND status='APPROVED'",(logid,))
    a.reload();p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    submit(p,"Încheie activitatea și blochează accesul la dosare")
    poll("SELECT id FROM Volunteer WHERE id=? AND status='COMPLETED'",(va,))
    assert vc.request.get(media).status==404
    a.reload();p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    form=form_with(p,"number");set_fields(form,{"number":"CERT-QA-A","skills":"Comunicare instituțională și evidență."});submit(form,"Înregistrează și generează certificatul + raport")
    cert=poll("SELECT code,minutes FROM VolunteerCertificate WHERE volunteerId=?",(va,))
    assert cert[1]==90
    doc=BASE+"/api/voluntariat/document/"+va+"?kind=certificate"
    assert vc.request.get(doc).status==200
    assert bc.request.get(doc).status==404
    assert anon.request.get(doc).status==404
    assert "Certificat înregistrat" in anon.request.get(BASE+"/verifica-voluntariat/"+cert[0]).text()
    # Standard moderation remains the only public release path. Test publish and archive.
    a.goto(BASE+"/admin/scrisori/"+sid)
    a.locator("div.bg-amber-50").filter(has_text="Preț țintă admin").locator('input[type="number"]').fill("100")
    submit(a,"Aprobă & Publică")
    poll("SELECT id FROM Scrisoare WHERE id=? AND moderationStatus='approved'",(sid,))
    assert anon.request.get(media).status==200
    a.goto(BASE+"/admin/scrisori/"+sid)
    submit(a,"Arhivează")
    poll("SELECT id FROM Scrisoare WHERE id=? AND moderationStatus='archived'",(sid,))
    assert anon.request.get(media).status==404
    a.goto(BASE+"/admin/voluntari");p=a.locator("details").filter(has_text="Voluntar Sintetic A").first;p.locator("summary").first.click()
    submit(p,"Revocă certificatul")
    poll("SELECT id FROM VolunteerCertificate WHERE volunteerId=? AND revokedAt IS NOT NULL",(va,))
    assert "Codul nu corespunde" in anon.request.get(BASE+"/verifica-voluntariat/"+cert[0]).text()
    assert vc.request.get(doc).status==404
    print("PASS: invitations, contract, activation, outreach, private intake isolation, admin import, pontage, access revocation, certificate/QR verification, publish/archive and certificate revocation.")
    browser.close()
