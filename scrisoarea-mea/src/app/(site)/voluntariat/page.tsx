import Link from "next/link"
import { getSession } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { getVolunteer, isVolunteerActive, todayRomania } from "@/lib/volunteer-access"
import { createOutreach, updateOutreach, submitVolunteerLetter, logVolunteerWork } from "@/app/actions/volunteer-actions"
import { VolunteerForm } from "@/components/volunteer/form"
import { Area, Confirm, Field, button, contactLabels, duration, field, panel, statusLabels } from "@/components/volunteer/fields"

export const dynamic = "force-dynamic"
export const metadata = { title: "Spațiu voluntari", robots: { index: false, follow: false } }

export default async function VolunteerPage() {
    const session = await getSession()
    if (!session) return <main className="max-w-3xl mx-auto p-6 py-16 space-y-4">
        <h1 className="text-3xl font-bold">Spațiu voluntari</h1>
        <p>Accesul este disponibil voluntarilor invitați de asociație, după verificarea emailului și semnarea contractului.</p>
        <div className="flex gap-4"><Link className={button} href="/login?returnTo=/voluntariat">Autentificare</Link><Link className="underline" href="/voluntariat/inregistrare">Creează cont</Link></div>
    </main>
    const v = await getVolunteer()
    if (!v) return <main className="max-w-3xl mx-auto p-6 py-16 space-y-3">
        <h1 className="text-3xl font-bold">Spațiu voluntari</h1>
        <p>{session.emailVerified ? "Contul nu are încă acces de voluntar. Dacă ai o invitație, finalizează înregistrarea și semnează contractul." : "Confirmă adresa ta de email înainte de activare."}</p>
        <Link className={button} href="/voluntariat/inregistrare">Finalizează înregistrarea</Link>
    </main>
    const active = isVolunteerActive(v)
    const agreement = await prisma.volunteerAgreement.findUnique({where:{volunteerId:v.id},select:{mode:true}})
    const [logs, certificate, contacts] = await Promise.all([
        prisma.volunteerWorkLog.findMany({ where: { volunteerId: v.id }, orderBy: {day: "desc"} }),
        prisma.volunteerCertificate.findUnique({ where: { volunteerId: v.id } }),
        active ? prisma.volunteerOutreach.findMany({ where: { volunteerId: v.id }, orderBy: {createdAt: "desc"}, include: {
            review:true, letters: { select: { id: true, status: true, reviewNote: true, childAlias: true, createdAt: true } }
        } }) : Promise.resolve([]),
    ])
    return <main className="max-w-5xl mx-auto p-6 py-10 space-y-6">
        {agreement?.mode==="TEST" && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900"><b>Mod TEST</b> · Folosește numai date fictive și scrisori demonstrative. Nicio instituție sau scrisoare de test nu poate fi publicată, iar certificatele oficiale sunt dezactivate.</div>}
        <header className="space-y-2"><h1 className="text-3xl font-bold">Bună, {v.name}!</h1>
            <p className="text-slate-600">Voluntariat · {statusLabels[v.status] || v.status} · {v.startDate} – {v.endDate}</p>
            <a className="underline text-sm" href={`/api/voluntariat/document/${v.id}?kind=contract`}>{agreement?.mode==="TEST"?"Descarcă documentul demonstrativ":"Descarcă contractul și anexele"}</a>
        </header>
        <div className="grid gap-3 sm:grid-cols-3">
            <div className={panel}><div className="text-sm text-slate-500">Contacte</div><div className="text-2xl font-bold">{contacts.length}</div></div>
            <div className={panel}><div className="text-sm text-slate-500">Scrisori transmise</div><div className="text-2xl font-bold">{contacts.reduce((n,c) => n+c.letters.length,0)}</div></div>
            <div className={panel}><div className="text-sm text-slate-500">Activitate aprobată</div><div className="text-2xl font-bold">{duration(logs.filter(l=>l.status==="APPROVED").reduce((n,l)=>n+l.minutes,0))}</div></div>
        </div>
        {active ? <>
            <section className={panel}>
                <h2 className="text-xl font-semibold">Cum ajuți copiii</h2>
                <ol className="list-decimal pl-5 text-sm space-y-2">
                    <li>Identifică și contactează conducerea centrelor de plasament, DGASPC și organizațiilor care îngrijesc copii.</li>
                    <li>Prezintă Visuri pe Hârtie și cere datele entității responsabile, CUI și un contact oficial.</li>
                    <li>Solicită scrisori de la instituție numai după confirmarea autorizată. Cere copii anonimizate, fără nume complete, adrese, CNP, fotografii ale copiilor sau detalii medicale.</li>
                    <li>Înregistrează contactul aici, actualizează statusul și transmite scrisorile în siguranță. Echipa verifică și decide publicarea; nu promite finanțare și nu contacta copiii direct.</li>
                    <li>Înregistrează zilnic timpul efectiv și activitatea. Coordonatorul validează pontajul.</li>
                </ol>
            </section>
            <section className={panel}><h2 className="text-xl font-semibold">Adaugă instituție contactată</h2>
                <VolunteerForm action={createOutreach}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field name="name" label="Denumire centru / organizație" maxLength={180} />
                        <Field name="cui" label="CUI entitate juridică responsabilă" maxLength={30} />
                        <Field name="county" label="Județ" maxLength={80} /><Field name="city" label="Localitate" maxLength={100} />
                        <Field name="contactName" label="Nume persoană de contact (instituție)" maxLength={120} />
                        <Field name="contactEmail" label="Email instituțional" type="email" maxLength={254} />
                        <Field name="contactPhone" label="Telefon instituțional (opțional)" required={false} maxLength={40} />
                    </div>
                    <Area name="notes" label="Observații despre contact, fără date ale copiilor" required={false} />
                    <button className={button}>Salvează contact</button>
                </VolunteerForm>
            </section>
            <section className="space-y-3"><h2 className="text-xl font-semibold">Instituțiile tale</h2>
                {contacts.length === 0 && <p className="text-slate-500">Nu ai înregistrat încă instituții.</p>}
                {contacts.map(c => <details className={panel} key={c.id}>
                    <summary className="cursor-pointer font-semibold">{c.name} · {contactLabels[c.contactStatus]} · {statusLabels[c.review?.status || "PENDING"]} · {c.letters.length} scrisori</summary>
                    <p className="text-sm">{c.city}, {c.county} · CUI {c.cui} · {c.contactName} · {c.contactEmail}</p>
                    <VolunteerForm action={updateOutreach.bind(null,c.id)}>
                        <label className="block text-sm font-medium">Stadiu <select className={field} name="status" defaultValue={c.contactStatus}>{Object.entries(contactLabels).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
                        <Area name="notes" label="Observații" required={false} value={c.notes}/>
                        <button className={button}>Actualizează</button>
                    </VolunteerForm>
                    {c.review?.note && <p className="text-sm text-slate-600">{c.review.note}</p>}
                    {c.contactStatus === "CONFIRMED" && c.review?.status !== "REJECTED" && <div className="border-t pt-4 space-y-3">
                        <h3 className="font-semibold">Trimite o scrisoare pentru verificare</h3>
                        <VolunteerForm action={submitVolunteerLetter.bind(null,c.id)}>
                            <div className="grid gap-3 sm:grid-cols-2"><Field name="childAlias" label="Prenume sau pseudonim (fără nume de familie)" maxLength={40}/><Field name="childAge" label="Vârstă" type="number"/></div>
                            <Area name="story" label="Textul scrisorii, anonimizat" maxLength={3000}/>
                            <Area name="wishList" label="1–5 obiecte dorite, separate prin virgulă"/>
                            <Area name="authorization" label="Referința acordului instituțional (data, funcția și canalul de confirmare; fără date ale copilului)"/>
                            <label className="block text-sm font-medium">Fotografie a scrisorii anonimizate (JPEG/PNG/WebP, max. 3 MB)<input className={field} name="image" type="file" accept="image/jpeg,image/png,image/webp" required/></label>
                            <Confirm name="redacted">Imaginea și textul nu conțin date de identificare ale copilului, fotografii ale acestuia ori date sensibile.</Confirm>
                            <Confirm name="authorized">Instituția a autorizat transmiterea scrisorii pentru verificare. Nu am contactat direct copilul.</Confirm>
                            <button className={button}>Trimite privat către echipă</button>
                        </VolunteerForm>
                    </div>}
                    <ul className="space-y-2 text-sm border-t pt-4">{c.letters.map(l => <li key={l.id}>{l.childAlias} · {statusLabels[l.status]} {l.reviewNote && <span className="text-slate-600">({l.reviewNote})</span>}</li>)}</ul>
                </details>)}
            </section>
            <section className={panel}><h2 className="text-xl font-semibold">Adaugă pontaj</h2>
                <VolunteerForm action={logVolunteerWork}>
                    <div className="grid gap-3 sm:grid-cols-2"><Field name="day" label="Data" type="date" value={todayRomania()}/><Field name="minutes" label="Minute efectiv lucrate (1–720)" type="number"/></div>
                    <Area name="activity" label="Activitate realizată, fără date ale copiilor" />
                    <button className={button}>Trimite pontajul</button>
                </VolunteerForm>
            </section>
        </> : <p className={panel}>Activitatea este inactivă. Poți consulta pontajele și documentele disponibile; contactează coordonatorul pentru clarificări.</p>}
        <section className={panel}><h2 className="text-xl font-semibold">Pontaje</h2>
            {logs.length ? logs.map(l => <div key={l.id} className="text-sm border-t pt-2"><b>{l.day} · {duration(l.minutes)} · {statusLabels[l.status]}</b><p>{l.activity}</p>{l.reviewNote && <p>{l.reviewNote}</p>}</div>) : <p>Niciun pontaj.</p>}
        </section>
        <section className={panel}><h2 className="text-xl font-semibold">Certificat și raport de activitate</h2>
            {certificate && !certificate.revokedAt ? <a className={button} href={`/api/voluntariat/document/${v.id}?kind=certificate`}>Descarcă documentul PDF pentru semnare</a> : <p className="text-sm text-slate-600">Disponibil după încheiere și validarea activității.</p>}
        </section>
    </main>
}
