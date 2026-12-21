import Link from "next/link"
import {redirect} from "next/navigation"
import {getSession} from "@/lib/auth"
import prisma from "@/lib/prisma"
import {acceptVolunteerAgreement} from "@/app/actions/volunteer-actions"
import {VolunteerForm} from "@/components/volunteer/form"
import {button,Confirm,Field,panel} from "@/components/volunteer/fields"
import {todayRomania} from "@/lib/volunteer-rules"
import {hashDocument} from "@/lib/volunteer-agreement-evidence"

export const dynamic = "force-dynamic"
export const metadata = {title:"Înregistrare voluntar",robots:{index:false,follow:false}}

export default async function RegistrationPage() {
    const session = await getSession()
    const base = "max-w-3xl mx-auto p-5 py-12 space-y-5"
    if (!session) return <main className={base}>
        <header><p className="text-sm text-teal-700 font-medium">Visuri pe Hârtie · Voluntariat</p><h1 className="text-3xl font-bold mt-2">Bine ai venit!</h1></header>
        <div className={panel}>
            <p>Folosește adresa la care ai primit invitația. Dacă ai deja un cont, nu crea altul.</p>
            <ol className="list-decimal pl-5 text-sm space-y-2"><li>Creează contul și confirmă emailul.</li><li>Citește și acceptă proiectul de contract.</li><li>Echipa validează contractul semnat înainte să începi.</li></ol>
            <div className="flex flex-wrap gap-3"><Link className={button} href="/register?portal=volunteer">Creează cont de voluntar</Link><Link className="underline p-2" href="/login?returnTo=/voluntariat/inregistrare">Am deja cont</Link></div>
        </div>
    </main>
    if (!session.emailVerified) return <main className={base}><h1 className="text-2xl font-bold">Confirmă adresa de email</h1><p>Confirmă emailul înainte de a accesa contractul.</p><Link className={button} href="/login?returnTo=/voluntariat/inregistrare">Cere un nou email de confirmare</Link></main>
    const v = await prisma.volunteer.findUnique({where:{email:session.email.toLowerCase()},include:{agreement:{select:{mode:true,document:true,documentHash:true,hostSigner:true,hostSignedAt:true,volunteerSignedAt:true,volunteerSignerId:true}}}})
    if (v?.userId===session.id && v.signedConfirmedAt) redirect("/voluntariat")
    const agreement=v?.agreement
    if(v?.status==="INVITED" && agreement?.mode==="REAL" && agreement.volunteerSignedAt && agreement.volunteerSignerId===session.id) return <main className={base}><header><p className="text-sm font-medium text-teal-700">Pasul 3 din 3</p><h1 className="text-2xl font-bold">Așteaptă validarea contractului</h1></header><p>Ai acceptat proiectul. Nu mai trebuie să refaci înregistrarea. Coordonatorul îți va spune cum finalizați semnarea și când poți începe.</p><a className="underline" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Descarcă proiectul și anexele</a></main>
    if (session.role!=="DONOR" || !v || v.status!=="INVITED" || !agreement || agreement.volunteerSignedAt || !v.endDate || v.endDate<todayRomania() || hashDocument(agreement.document)!==agreement.documentHash) return <main className={base}><h1 className="text-2xl font-bold">Invitația nu este disponibilă</h1><p>Verifică dacă folosești contul cu adresa invitată. Dacă ai primit invitația, contactează coordonatorul pentru actualizarea dosarului.</p><Link className="underline" href="/voluntariat">Înapoi la portal</Link></main>
    return <main className={base}>
        <header><p className="text-sm font-medium text-teal-700">Email confirmat · Pasul 2 din 3</p><h1 className="text-3xl font-bold mt-2">{agreement.mode==="TEST"?"Contractul tău de voluntariat (TEST)":"Proiectul tău de contract"}</h1><p className="text-slate-600 mt-2">Bună, {v.name}! Citește documentele și confirmă acordul pentru a finaliza înregistrarea.</p></header>
        <section className={panel}>
            <div className="rounded-lg border border-teal-200 bg-teal-50 p-4"><p className="font-semibold text-teal-900">{agreement.mode==="TEST"?"Ofertă demonstrativă confirmată de":"Proiect aprobat de"} {agreement.hostSigner}</p><p className="text-sm text-teal-800">{agreement.hostSignedAt.toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"})} · Contract nr. {v.contractNumber}</p></div>
            <article className="border rounded-lg p-4 sm:p-6 max-h-[34rem] overflow-auto space-y-4" tabIndex={0} aria-label="Contract și anexe">
                {agreement.document.split("\n\n").map((paragraph,i)=>i===0?<h2 className="text-lg font-bold" key={i}>{paragraph}</h2>:<p key={i} className={/^(\d\. |ANEXA |Semnare electronică)/.test(paragraph)?"font-semibold text-slate-900":"text-sm leading-relaxed text-slate-700"}>{paragraph}</p>)}
            </article>
            <a className="underline text-sm" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Descarcă oferta și anexele PDF</a>
        </section>
        <section className={panel}>
            <h2 className="text-xl font-bold">{agreement.mode==="TEST"?"Simulează semnarea":"Confirmă proiectul"}</h2>
            <VolunteerForm action={acceptVolunteerAgreement.bind(null,agreement.documentHash)} successMessage={agreement.mode==="TEST"?"Test finalizat. Se deschide portalul demonstrativ.":"Proiect acceptat. Așteaptă validarea contractului."} redirectTo={agreement.mode==="TEST"?"/voluntariat":"/voluntariat/inregistrare"}>
                {agreement.mode==="TEST"?<p className="text-sm font-bold text-amber-800">TEST: nu introduce date reale și nu încărca scrisori reale.</p>:<Field name="identification" label="Domiciliul tău (localitate, județ și adresă)" maxLength={200} placeholder="Nu încărca acte de identitate sau CNP"/>}
                <Field name="signer" label="Numele tău din contract" maxLength={150} value={v.name}/>
                <Confirm name="adult">Confirm că am împlinit 18 ani, am capacitate deplină de exercițiu și datele declarate îmi aparțin.</Confirm>
                <Confirm name="instructed">Am citit fișa de protecție, confidențialitate și instrucțiunile; știu cum să contactez coordonatorul și voi cere instruire suplimentară înainte de activitate dacă este necesar.</Confirm>
                <Confirm name="signed">Am citit și accept documentul și anexele. În modul TEST simulez semnarea; în modul real aceasta este doar confirmarea proiectului.</Confirm>
                <p className="text-xs text-slate-500">Se înregistrează numele, contul, data, ora și amprenta documentului. Semnătura nu este calificată. În modul real, semnăturile valabile se verifică separat înainte de activare.</p>
                <button className={button}>{agreement.mode==="TEST"?"Semnează și finalizează testul":"Confirmă proiectul"}</button>
            </VolunteerForm>
        </section>
    </main>
}
