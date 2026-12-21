import { readFileSync } from "node:fs"
import path from "node:path"
import fontkit from "@pdf-lib/fontkit"
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import QRCode from "qrcode"

type VolunteerDocument = {
    name: string; email: string; identification: string | null; contractNumber: string | null;
    contractDate: string | null; startDate: string | null; endDate: string | null;
    coordinator: string | null; representative: string | null; hostName: string | null;
    hostCui: string | null; hostAddress: string | null;
}
type Certificate = {number:string; code:string; issuedAt:Date; minutes:number; report:string; skills:string}
type Log = {day:string;minutes:number;activity:string}
const colors = { ink:rgb(.12,.16,.22), subtle:rgb(.32,.37,.45), line:rgb(.75,.79,.84) }
const fmt = (date: string | null) => date ? date.split("-").reverse().join(".") : "________________"
const val = (s: string | null) => s || "________________"
const duration = (m:number) => `${Math.floor(m/60)} ore și ${m%60} minute`

async function composer() {
    const pdf = await PDFDocument.create()
    pdf.registerFontkit(fontkit)
    const regular = await pdf.embedFont(readFileSync(path.join(process.cwd(),"private/fonts/NotoSans-Regular.ttf")), {subset:true})
    const bold = await pdf.embedFont(readFileSync(path.join(process.cwd(),"private/fonts/NotoSans-Bold.ttf")), {subset:true})
    const margin=48, width=499, top=790, bottom=52
    let page: PDFPage
    let y: number
    const newPage = () => {
        page = pdf.addPage([595,842])
        y = top
        page.drawText("VISURI PE HÂRTIE", {x:margin,y:y+15,font:bold,size:9,color:colors.subtle})
    }
    function wrap(text:string, font:PDFFont, size:number) {
        const lines:string[]=[]
        for (const paragraph of text.split("\n")) {
            let line=""
            for (const word of paragraph.split(/\s+/)) {
                if (!word) continue
                const next=line ? line+" "+word:word
                if (font.widthOfTextAtSize(next,size)<=width) {line=next;continue}
                if (line) lines.push(line)
                line=""
                for (const ch of word) {
                    if (font.widthOfTextAtSize(line+ch,size)>width && line) {lines.push(line);line=""}
                    line+=ch
                }
            }
            lines.push(line)
        }
        return lines
    }
    function text(content:string, opts:{strong?:boolean;size?:number;gap?:number}={}) {
        const font=opts.strong?bold:regular, size=opts.size||10
        for (const line of wrap(content,font,size)) {
            if (y<bottom+size+5) newPage()
            if (line) page.drawText(line,{x:margin,y,font,size,color:colors.ink})
            y-=size+5
        }
        y-=opts.gap??7
    }
    function heading(t:string) { if(y<bottom+70)newPage();text(t,{strong:true,size:12,gap:5}) }
    function title(t:string) {newPage();text(t,{strong:true,size:17,gap:10})}
    function signatures(a:string,b:string) {
        if(y<bottom+80)newPage()
        y-=15
        page.drawLine({start:{x:margin,y},end:{x:margin+210,y},color:colors.line})
        page.drawLine({start:{x:margin+280,y},end:{x:margin+499,y},color:colors.line})
        page.drawText(a,{x:margin,y:y-15,font:regular,size:9,color:colors.subtle})
        page.drawText(b,{x:margin+280,y:y-15,font:regular,size:9,color:colors.subtle})
        y-=38
    }
    async function qr(url:string) {
        const image=await pdf.embedPng(await QRCode.toBuffer(url,{width:250,margin:1,errorCorrectionLevel:"M"}))
        if(y<bottom+105)newPage()
        page.drawImage(image,{x:margin,y:y-88,width:88,height:88})
        y-=96
        text(url,{size:8})
    }
    async function save() {
        const pages=pdf.getPages()
        pages.forEach((p,i)=>p.drawText(`Pagina ${i+1} / ${pages.length}`,{x:margin,y:28,font:regular,size:9,color:colors.subtle}))
        return pdf.save()
    }
    return {text,heading,title,signatures,qr,save}
}
function host(v:VolunteerDocument) {return `${val(v.hostName)}, CUI ${val(v.hostCui)}, sediul ${val(v.hostAddress)}, reprezentată legal de ${val(v.representative)}.`}

export async function makeVolunteerContract(v:VolunteerDocument) {
    const d=await composer()
    d.title("Contract de voluntariat • model pentru semnare")
    d.text(`Nr. ${val(v.contractNumber)} din ${fmt(v.contractDate)}. În temeiul Legii nr. 78/2014.`,{strong:true})
    d.heading("1. Părțile")
    d.text("Organizația-gazdă: "+host(v))
    d.text(`Voluntar: ${v.name}, date de identificare: ${val(v.identification)}, email: ${v.email}.`)
    d.heading("2. Obiectul, perioada și locul")
    d.text(`Activitate de interes public, neremunerată, în sprijinul proiectului Visuri pe Hârtie: contactarea instituțiilor, centralizarea datelor instituționale și transmiterea scrisorilor anonimizate, conform fișei anexate. Activitatea se realizează remote, în perioada ${fmt(v.startDate)} – ${fmt(v.endDate)}, cu program flexibil convenit cu coordonatorul ${val(v.coordinator)}. Pontajul reflectă timpul efectiv verificat. Părțile stabilesc concret timpul disponibil înainte de semnare: ____________________.`)
    d.heading("3. Cerințe și drepturi")
    d.text("Cerințe: comunicare respectuoasă, utilizarea unui calculator și a internetului, respectarea instrucțiunilor de protecție, confidențialitate și acuratețe. Capacitatea și cerințele de sănătate aplicabile se verifică înainte de activitate; documente/alte cerințe convenite: ____________________. Voluntarul are dreptul la activități potrivite capacității și disponibilității, timp liber adecvat, confidențialitate, protecția datelor, instruire și certificat însoțit de raport, la cerere.")
    d.heading("4. Obligațiile părților")
    d.text("Voluntarul prestează activitatea fără remunerație, respectă fișele anexate și instrucțiunile coordonatorului, își anunță indisponibilitatea, înregistrează corect activitatea, nu contactează direct minorii și păstrează confidențialitatea pe durata contractului și 2 ani după încetare. Organizația asigură coordonarea, instruirea, condițiile de protecție specifice activității și evidența și evaluarea voluntarului.")
    d.text("Cheltuielile eligibile de transport, hrană, cazare sau alte cheltuieli ocazionate de activitate pot fi suportate de organizație în limita bugetului și numai cu acord prealabil; nu reprezintă remunerație. Orice renunțare la cheltuieli se consemnează separat conform legii.")
    d.heading("5. Încetare și litigii")
    d.text("Contractul încetează la termen/îndeplinirea prestațiilor, de comun acord, la încetarea organizației, prin denunțare unilaterală motivată în scris cu preaviz de 15 zile, ori prin reziliere pentru neîndeplinirea obligațiilor în condițiile legii/contractului. Modificările se convin în scris. Litigiile se soluționează amiabil, prin mediere sau instanța competentă. Se întocmește în limba română, în două exemplare, câte unul pentru fiecare parte; fișele anexate fac parte integrantă.")
    d.signatures("Reprezentant legal","Voluntar")
    d.title("Anexa 1 • Fișa de voluntariat")
    d.text(`Contract nr. ${val(v.contractNumber)}. Voluntar: ${v.name}. Coordonator: ${val(v.coordinator)}.`)
    d.heading("Atribuții")
    d.text("1. Identifică organizații, DGASPC și centre de plasament; comunică doar cu reprezentanți instituționali.\n2. Prezintă proiectul, confirmă interesul, înregistrează denumirea juridică, CUI, localitatea și contactul oficial.\n3. Solicită confirmarea reprezentantului autorizat și scrisori anonimizate; nu solicită CNP, adresă, nume complet, imagini ale copilului sau informații medicale.\n4. Transmite scrisorile în spațiul privat; nu publică și nu promite finanțare.\n5. Actualizează stadiul contactelor, raportează erorile și pontajul real; coordonatorul verifică exactitatea și activitatea.")
    d.heading("Evaluare")
    d.text("Criterii: acuratețe, respectarea limitelor și confidențialității, contacte valide, calitatea dosarelor și evidența timpului efectiv; fără indicatori care să încurajeze colectarea excesivă de date.")
    d.signatures("Coordonator","Voluntar")
    d.title("Anexa 2 • Fișa de protecție a voluntarului")
    d.text(`Contract nr. ${val(v.contractNumber)}. Activitate remote, la calculator. Coordonator: ${val(v.coordinator)}.`)
    d.heading("Instrucțiuni de protecție")
    d.text("Utilizează un spațiu de lucru sigur, echipamente în stare bună, iluminare adecvată și pauze regulate. Nu desfășura activități în afara fișei fără acord și instruire suplimentară. Semnalează coordonatorului incidentele, riscurile și indisponibilitatea; în caz de urgență pune siguranța pe primul loc.")
    d.heading("Confidențialitate și securitate")
    d.text("Folosește propriul cont verificat, parolă unică, dispozitiv securizat și conexiune de încredere. Nu împărți accesul, nu retransmite scrisori sau date prin conturi personale, nu păstra copii după transmitere și nu publica informații în social media. Nu solicita date de identificare/sensibile ale copiilor și raportează imediat incidentele de securitate sau conținutul neanonimizat. Instrucțiunile, riscurile specifice și contactul de escaladare se confirmă de coordonator înaintea începerii.")
    d.text("Instruire efectuată la data: ________________\nContact coordonator / incidente: ______________________________")
    d.signatures("Coordonator","Voluntar")
    d.text("Model pentru verificare, completare și semnare; nu reprezintă un contract semnat.",{size:9})
    return d.save()
}

export async function makeVolunteerCertificate(v:VolunteerDocument,c:Certificate) {
    const d=await composer()
    const logs=JSON.parse(c.report) as Log[]
    const issued=c.issuedAt.toLocaleDateString("ro-RO",{timeZone:"Europe/Bucharest"})
    const period=logs.length ? `${fmt(logs[0].day)} – ${fmt(logs[logs.length-1].day)}` : "—"
    d.title("Certificat de voluntariat")
    d.text(`Nr. ${c.number} / ${issued}`,{strong:true,size:12})
    d.text("Organizația-gazdă: "+host(v))
    d.text(`Se certifică activitatea voluntarului ${v.name}, date de identificare: ${val(v.identification)}, în baza contractului nr. ${val(v.contractNumber)} / ${fmt(v.contractDate)}.`)
    d.text(`Perioada activității efective: ${period}. Durata totală validată: ${duration(c.minutes)}.`,{strong:true})
    d.text(`Coordonator: ${val(v.coordinator)}. Reprezentant legal: ${val(v.representative)}.`)
    d.text("Voluntarul și organizația emitentă sunt responsabili pentru veridicitatea datelor și informațiilor cuprinse în acest certificat.")
    d.text("Raportul de activitate este anexat. Documentul necesită semnăturile corespunzătoare pentru utilizare oficială.",{size:9})
    d.signatures("Reprezentant legal","Coordonator voluntari")
    d.heading("Verificare în registru")
    await d.qr("https://www.visuripehartie.ro/verifica-voluntariat/"+c.code)
    d.title("Raport de activitate • anexă la certificat")
    d.text(`Certificat nr. ${c.number} / ${issued}. Voluntar: ${v.name}. Perioadă: ${period}. Total: ${duration(c.minutes)}.`)
    d.heading("Atribuții asumate")
    d.text("Contactarea reprezentanților instituțiilor, centralizarea datelor instituționale, colectarea și transmiterea scrisorilor anonimizate, raportarea activității conform fișei de voluntariat.")
    d.heading("Activități validate")
    for(const log of logs) d.text(`${fmt(log.day)} · ${duration(log.minutes)}: ${log.activity}`)
    d.heading("Aptitudini dobândite")
    d.text(c.skills)
    d.signatures("Coordonator voluntari","Reprezentant legal")
    return d.save()
}

export async function makeSignedVolunteerAgreement(agreement:{
    mode?:string;document:string;documentHash:string;hostSigner:string;hostSignedAt:Date;hostSignerId:string;
    volunteerSigner:string|null;volunteerSignerId:string|null;volunteerSignedAt:Date|null;identification:string|null;acceptanceHash:string|null
}) {
    const d=await composer()
    d.title(agreement.mode==="REAL"?"Proiect de contract • fără semnături valide": "TEST • Document demonstrativ – fără valoare contractuală")
    for (const paragraph of agreement.document.split("\n\n")) {
        if (/^(\d\. |ANEXA |Semnare electronică)/.test(paragraph)) d.heading(paragraph)
        else d.text(paragraph)
    }
    d.heading("Evidența semnării electronice")
    d.text(`Organizație: ${agreement.hostSigner} | ${agreement.hostSignedAt.toISOString()} | cont: ${agreement.hostSignerId}`)
    d.text(`Amprentă SHA-256 a textului: ${agreement.documentHash}`,{size:9})
    if (agreement.volunteerSignedAt) {
        d.text(`Voluntar: ${agreement.volunteerSigner} | ${agreement.volunteerSignedAt.toISOString()} | cont: ${agreement.volunteerSignerId}`)
        d.text(`Domiciliu declarat: ${agreement.identification}`)
        d.text(`Amprentă SHA-256 a acceptării: ${agreement.acceptanceHash}`,{size:9})
        d.text("Evidența acceptării din aplicație. Nu reprezintă un contract valabil semnat și nu conferă dreptul la activitate reală.",{size:9})
    } else d.text("Proiectul a fost aprobat de reprezentant. Acceptarea din aplicație este în așteptare.")
    return d.save()
}
