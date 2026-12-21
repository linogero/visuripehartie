import Link from "next/link"
import { notFound } from "next/navigation"
import { volunteerBadge, volunteerWorkflow } from "@/lib/volunteer-workflow"
import prisma from "@/lib/prisma"
import { requireVolunteerAdmin, todayRomania } from "@/lib/volunteer-access"
import { resendVolunteerInvitation, reviewOutreach, activateVerifiedLegalContract, approveTestLetter, suspendVolunteer, completeVolunteer, reviewVolunteerWork, rejectVolunteerLetter, importVolunteerLetter, issueVolunteerCertificate, revokeVolunteerCertificate, verifyOutreachInstitution, linkOutreachPartner } from "@/app/actions/volunteer-actions"
import { VolunteerForm } from "@/components/volunteer/form"
import { Area, Confirm, Field, button, contactLabels, duration, field, panel, statusLabels } from "@/components/volunteer/fields"
import { VolunteerInviteForm } from "@/components/volunteer/invite-form"
import { SITE_EMAIL } from "@/lib/seo/site"
import { getSponsorshipBeneficiary } from "@/lib/sponsorship/beneficiary"

export const dynamic = "force-dynamic"

const root = "/admin/voluntari"
const views = [
    { id: "contract", label: "Invitație și contract" },
    { id: "activitate", label: "Instituții și scrisori" },
    { id: "pontaj", label: "Pontaj" },
    { id: "documente", label: "Documente și acces" },
]

export default async function AdminVolunteersPage({ searchParams }: {
    searchParams: Promise<{ actiune?: string; voluntar?: string; tab?: string; stare?: string; invitatie?: string }>
}) {
    await requireVolunteerAdmin()
    const { actiune, voluntar, tab: requestedTab, stare, invitatie } = await searchParams
    const today = todayRomania()
    const newInvite = actiune === "nou"
    if (!voluntar && !newInvite) {
        const volunteers = await prisma.volunteer.findMany({
            orderBy: { createdAt: "desc" },
            select: { id: true, name: true, email: true, status: true, endDate: true,
                agreement: { select: { mode: true, volunteerSignedAt: true, legalConfirmedAt: true } },
                invitation: { select: { status: true } },
                _count: { select: { outreaches: true, workLogs: { where: { status: "PENDING" } } } },
            },
        })
        const groups = [
            { id: "toate", label: "Toți", count: volunteers.length },
            { id: "in-asteptare", label: "În așteptare", count: volunteers.filter(v => v.status === "INVITED").length },
            { id: "activi", label: "Activi", count: volunteers.filter(v => v.status === "ACTIVE" && (!v.endDate || v.endDate >= today)).length },
            { id: "inactivi", label: "Inactivi", count: volunteers.filter(v => v.status !== "INVITED" && (v.status !== "ACTIVE" || !!v.endDate && v.endDate < today)).length },
        ]
        const filter = groups.some(g => g.id === stare) ? stare : "toate"
        const filtered = volunteers.filter(v => {
            const active = v.status === "ACTIVE" && (!v.endDate || v.endDate >= today)
            return filter === "toate" || (filter === "in-asteptare" && v.status === "INVITED") ||
                (filter === "activi" && active) || (filter === "inactivi" && !active && v.status !== "INVITED")
        })
        return <div className="space-y-5 max-w-5xl">
            <header className="flex flex-wrap justify-between items-start gap-4">
                <div><h1 className="text-2xl font-bold">Voluntari</h1><p className="text-sm text-slate-600 mt-1">Vezi cine este activ și ce urmează pentru fiecare voluntar.</p></div>
                <Link className={button} href={`${root}?actiune=nou`}>+ Adaugă voluntar</Link>
            </header>
            <nav aria-label="Filtre voluntari" className="flex flex-wrap gap-2">
                {groups.map(g => <Link key={g.id} href={g.id === "toate" ? root : `${root}?stare=${g.id}`} aria-current={filter === g.id ? "page" : undefined}
                    className={`rounded-lg border px-3 py-2 text-sm ${filter === g.id ? "bg-slate-900 text-white" : "bg-white text-slate-800 hover:bg-slate-50"}`}>{g.label} <span className="ml-1 font-semibold">{g.count}</span></Link>)}
            </nav>
            <section className={panel} aria-labelledby="volunteers-list">
                <h2 id="volunteers-list" className="text-lg font-semibold">Lista voluntarilor</h2>
                {filtered.length === 0 && <p className="text-sm text-slate-600">{volunteers.length ? "Nu există voluntari în acest filtru." : "Nu ai încă voluntari. Adaugă primul voluntar din butonul de mai sus."}</p>}
                <ul className="divide-y">
                    {filtered.map(v => {
                        const step = volunteerWorkflow(v, today)
                        const href = `${root}?voluntar=${encodeURIComponent(v.id)}&tab=${step.tab}`
                        return <li key={v.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                            <div className="min-w-0"><Link className="font-semibold hover:underline" href={href}>{v.name}</Link>
                                <p className="text-sm text-slate-600 break-words">{v.email}</p>
                                <p className="text-xs text-slate-600">{v._count.outreaches} instituții{v._count.workLogs ? ` · ${v._count.workLogs} pontaje de verificat` : ""}</p>
                            </div>
                            <div><span className={`rounded-full px-2 py-1 text-xs font-medium ${volunteerBadge[step.tone]}`}>{step.status}{v.agreement?.mode === "TEST" ? " · TEST" : ""}</span><p className="text-sm mt-2 text-slate-600">{step.next}</p></div>
                            <Link className="text-sm font-semibold text-slate-900 underline underline-offset-4 py-2 sm:text-right" href={href} aria-label={`${step.button}: ${v.name}`}>{step.button}</Link>
                        </li>
                    })}
                </ul>
            </section>
        </div>
    }

    const host = getSponsorshipBeneficiary()
    const lastHost = await prisma.volunteer.findFirst({
        where: { hostCui: host.cif, hostName: host.name, hostAddress: { not: null }, agreement: { mode: "REAL" } },
        orderBy: { createdAt: "desc" }, select: { hostAddress: true },
    })
    const configuredAddress = host.address && !/^rom[aâ]nia$/i.test(host.address) ? host.address : ""
    const defaults = {
        name: "", email: "", startDate: today, endDate: "", schedule: "",
        coordinator: "Eugen Costachescu", coordinatorContact: SITE_EMAIL,
        hostName: host.name, hostCui: host.cif, hostAddress: configuredAddress || lastHost?.hostAddress || "",
    }
    if (newInvite && !voluntar) return <div className="space-y-5 max-w-3xl">
        <Link href={root} className="text-sm underline">Înapoi la lista voluntarilor</Link>
        <header><h1 className="text-2xl font-bold">Adaugă voluntar</h1><p className="text-sm text-slate-600 mt-1">Completează datele de bază, verifică oferta și trimite invitația.</p></header>
        <section className={panel}><VolunteerInviteForm defaults={defaults}/></section>
    </div>

    if (!voluntar || voluntar.length > 100) notFound()
    const v = await prisma.volunteer.findUnique({
        where: { id: voluntar },
        include: {
            certificate: true, agreement:{select:{mode:true,hostSigner:true,hostSignedAt:true,volunteerSigner:true,volunteerSignedAt:true,legalConfirmedAt:true}},
            invitation: true, workLogs: {orderBy:{day:"desc"}},
            outreaches: {orderBy:{createdAt:"desc"}, include:{ review:true, letters:{ select:{
                id:true, childAlias:true, childAge:true, story:true, wishList:true, authorization:true, status:true, reviewNote:true, scrisoareId:true,
            } } } },
        },
    })
    if (!v) notFound()
    const step = volunteerWorkflow(v, today)
    const tab = views.some(view => view.id === requestedTab) ? requestedTab : step.tab
    const institutions = tab === "activitate" ? await prisma.institution.findMany({
        select:{ id:true, name:true, cui:true, verified:true, disabledAt:true, contactEmail:true, _count:{select:{users:true}} }, orderBy:{name:"asc"},
    }) : []
    const pendingLogs = v.workLogs.filter(log => log.status === "PENDING").length
    const pendingLetters = v.outreaches.reduce((n, o) => n + o.letters.filter(l => l.status === "PENDING").length, 0)
    return <article className="max-w-5xl space-y-5">
            <Link href={root} className="text-sm underline">Înapoi la lista voluntarilor</Link>
            <header>
                <div className="flex items-center flex-wrap gap-2"><h1 className="text-2xl font-bold">{v.name}</h1>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${volunteerBadge[step.tone]}`}>{step.status}{v.agreement?.mode === "TEST" ? " · TEST" : ""}</span></div>
                <p className="text-sm text-slate-600 break-words">{v.email}{v.contractNumber ? ` · ${v.contractNumber}` : ""}</p>
            </header>
            <nav aria-label="Secțiuni dosar" className="flex flex-wrap gap-2">
                {views.map(view => <Link key={view.id} href={`${root}?voluntar=${encodeURIComponent(v.id)}&tab=${view.id}`} aria-current={tab === view.id ? "page" : undefined}
                    className={`rounded-lg border px-3 py-2 text-sm ${tab === view.id ? "bg-slate-900 text-white" : "bg-white hover:bg-slate-50"}`}>{view.label}{view.id === "activitate" && pendingLetters > 0 ? ` (${pendingLetters})` : view.id === "pontaj" && pendingLogs > 0 ? ` (${pendingLogs})` : ""}</Link>)}
            </nav>
            {invitatie === "trimisa" && <p role="status" className="text-sm text-emerald-800">Invitația a fost acceptată pentru livrare. Așteaptă înregistrarea voluntarului.</p>}
            {invitatie === "esuata" && <p role="alert" className="text-sm text-red-700">Oferta a fost salvată, dar emailul nu a plecat. Folosește „Retrimite invitația”.</p>}
            {tab === "contract" && <section className={panel}>
            {v.status==="INVITED" && !v.agreement && <div className="border rounded-lg p-4 space-y-3">
                <h3 className="font-semibold">Pregătește invitația</h3>
                <VolunteerInviteForm existingVolunteerId={v.id} defaults={{...defaults,name:v.name,email:v.email,startDate:v.startDate && v.startDate>=todayRomania()?v.startDate:defaults.startDate,endDate:v.endDate || "",hostAddress:v.hostAddress || defaults.hostAddress,coordinator:v.coordinator || defaults.coordinator}}/>
            </div>}
            {v.agreement && <div className="border rounded-lg p-4 space-y-3">
                <h3 className="font-semibold">Contract și înregistrare</h3>
                <p className="text-sm">{v.agreement.mode==="TEST"?"Ofertă demonstrativă confirmată de":"Proiect aprobat de"} {v.agreement.hostSigner} la {v.agreement.hostSignedAt.toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"})}.</p>
                <p className="text-sm">Email invitație: <strong>{v.invitation?.status==="SENT"?"Acceptat pentru livrare de Resend":v.invitation?.status==="FAILED"?"Trimitere eșuată. Poți retrimite.":v.invitation?.status==="SENDING"?"Trimitere în curs / de verificat":"Netrimis"}</strong>{v.invitation?.sentAt && " · "+v.invitation.sentAt.toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"})}</p>
                <p className="text-sm">{v.agreement.volunteerSignedAt ? "Acceptat în aplicație de "+v.agreement.volunteerSigner+" la "+v.agreement.volunteerSignedAt.toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"}) : "Așteaptă confirmarea emailului și semnarea voluntarului."}</p>
                <a className="underline text-sm" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Descarcă documentul și evidența semnării</a>
                {v.status==="INVITED" && !v.agreement.volunteerSignedAt && (!v.endDate || v.endDate >= today) && <VolunteerForm action={resendVolunteerInvitation.bind(null,v.id)}><button className={button}>Retrimite invitația</button></VolunteerForm>}
                {v.agreement.mode==="REAL" && !v.agreement.legalConfirmedAt && <p className="text-sm text-amber-800">Semnarea validă juridic este în așteptare. Acceptarea din cont nu înlocuiește semnătura calificată/avansată eligibilă.</p>}
                {v.agreement.mode==="REAL" && v.agreement.volunteerSignedAt && !v.agreement.legalConfirmedAt && v.status==="INVITED" && <VolunteerForm action={activateVerifiedLegalContract.bind(null,v.id)}>
                    <label className="block text-sm">Exemplar PDF complet, semnat valabil de ambele părți (max. 2 MB)<input className={field} type="file" name="signedPdf" accept="application/pdf" required/></label>
                    <Confirm name="legallySigned">Am verificat identitatea, capacitatea, instruirea, semnăturile valabile ale ambelor părți, anexele și predarea exemplarului. Confirm înregistrarea înainte de activitate.</Confirm>
                    <button className={button}>Validează contractul semnat și activează</button>
                </VolunteerForm>}
            </div>}
            </section>}
            {tab === "activitate" && <section className={panel}><h2 className="text-lg font-semibold">Instituții și scrisori</h2>
                {v.outreaches.length===0 && <p className="text-sm text-slate-500">Niciun contact.</p>}
                {v.outreaches.map(o => <details key={o.id} className="border rounded-lg p-3 space-y-3">
                    <summary className="cursor-pointer font-medium">{o.name} · {contactLabels[o.contactStatus]} · {statusLabels[o.review?.status || "PENDING"]} · {o.letters.length} scrisori</summary>
                    <p className="text-sm">CUI {o.cui} · {o.city}, {o.county} · {o.contactName} · {o.contactEmail} · {o.contactPhone}</p><p className="text-sm">{o.notes}</p>
                    <div className="rounded border p-3 space-y-2">
                        <p className="text-sm font-semibold">Dosar instituție: {statusLabels[o.review?.status || "PENDING"]}</p>
                        {o.review?.note && <p className="text-sm">{o.review.note}</p>}
                        {o.contactStatus==="CONFIRMED" && <VolunteerForm action={reviewOutreach.bind(null,o.id)}>
                            <input type="hidden" name="status" value="APPROVED"/>
                            <Confirm name="verified">Am verificat independent datele instituției, CUI-ul și reprezentantul autorizat.</Confirm>
                            <button className={button}>Aprobă instituția</button>
                        </VolunteerForm>}
                        <VolunteerForm action={reviewOutreach.bind(null,o.id)}>
                            <input type="hidden" name="status" value="REJECTED"/>
                            <Area name="note" label="Motivul respingerii"/><button className="text-sm text-red-700 underline">Respinge instituția</button>
                        </VolunteerForm>
                    </div>
                    {v.agreement?.mode!=="TEST" && !institutions.some(i=>i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui) && o.contactStatus==="CONFIRMED" && o.review?.status==="APPROVED" && <div className="border rounded p-3 space-y-3">
                        <p className="text-sm text-amber-800">CUI nou. Administratorul poate înregistra instituția dacă a confirmat independent identitatea juridică și reprezentantul autorizat. Nu este necesar ca voluntarul să creeze cont în numele instituției.</p>
                        <VolunteerForm action={verifyOutreachInstitution.bind(null,o.id)}>
                            <div className="grid gap-3 sm:grid-cols-2"><Field name="legalName" label="Denumire legală verificată" value={o.name}/><Field name="publicName" label="Denumire publică aprobată" value={o.name}/>
                            <Field name="address" label="Sediu legal (privat)"/><Field name="representativeRole" label="Funcție reprezentant autorizat"/></div>
                            <label className="block text-sm">Tip instituție<select name="institutionType" className={field} required><option value="CENTRU_PLASAMENT">Centru de plasament</option><option value="CASA_DE_COPII">Casă de copii</option><option value="ORFELINAT">Orfelinat</option><option value="ONG">ONG</option><option value="FUNDATIE">Fundație</option><option value="ALTUL">Altul / DGASPC</option></select></label>
                            <Confirm name="verified">Am verificat CUI-ul, datele de contact oficiale și autoritatea reprezentantului, independent de voluntar.</Confirm>
                            <button className={button}>Înregistrează instituția verificată</button>
                        </VolunteerForm>
                    </div>}
                    {v.agreement?.mode!=="TEST" && institutions.filter(i=>i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui).map(i=><div key={i.id} className="rounded border p-3 text-sm space-y-2">
                        <p>{i.name} · {i.disabledAt ? "Dezactivată" : i.verified ? "Verificată" : "În verificare"}</p>
                        {!i.verified && <Link className="underline" href="/admin/partners">Verifică în Parteneri</Link>}
                        {i.verified && !i.disabledAt && !i._count.users && i.contactEmail && <VolunteerForm action={linkOutreachPartner.bind(null,i.id)}>
                            <p>Pentru accesul la livrări și dovezi, reprezentantul instituției își creează și verifică un cont standard cu {i.contactEmail}.</p>
                            <Confirm name="confirmed">Am acordul explicit al titularului verificat și confirm că poate reprezenta instituția. Contul va deveni partener.</Confirm>
                            <button className={button}>Asociază contul oficial</button>
                        </VolunteerForm>}
                    </div>)}
                    {o.letters.map(l => <article key={l.id} className="rounded border bg-slate-50 p-4 space-y-3">
                        <h4 className="font-medium">{l.childAlias}, {l.childAge} ani · {statusLabels[l.status]}</h4>
                        <p className="text-sm whitespace-pre-wrap">{l.story}</p>
                        <p className="text-sm"><b>Dorințe:</b> {l.wishList}</p>
                        <p className="text-sm"><b>Confirmare raportată:</b> {l.authorization}</p>
                        {l.status==="PENDING" && <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img className="max-w-full max-h-80 object-contain border bg-white" src={`/api/voluntariat/media/${l.id}`} alt="Scan anonimizat, privat"/>
                            {o.review?.status==="APPROVED" && o.contactStatus==="CONFIRMED" ? v.agreement?.mode==="TEST" ? <VolunteerForm action={approveTestLetter.bind(null,l.id)}>
                                <Confirm name="verified">Confirm verificarea scrisorii demonstrative.</Confirm><button className={button}>Aprobă scrisoarea (TEST)</button>
                            </VolunteerForm> : <VolunteerForm action={importVolunteerLetter.bind(null,l.id)}>
                                <label className="block text-sm">Instituție verificată<select name="institutionId" required className={field}><option value="">Alege instituția</option>{institutions.filter(i=>i.verified && !i.disabledAt && i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui).map(i=><option key={i.id} value={i.id}>{i.name} · {i.cui}</option>)}</select></label>
                                <Confirm name="verified">Am verificat independent instituția și autorizarea; imaginea și textul sunt anonimizate, eligibile pentru moderare.</Confirm>
                                <button className={button}>Importă în moderare (nu publică)</button>
                            </VolunteerForm> : <p className="text-sm text-amber-700">Aprobă întâi instituția.</p>}
                            <VolunteerForm action={rejectVolunteerLetter.bind(null,l.id)}><Area name="note" label="Motivul respingerii"/><button className="text-sm text-red-700 underline">Respinge și elimină scanul privat</button></VolunteerForm>
                        </>}
                        {l.reviewNote && <p className="text-sm">{l.reviewNote}</p>}
                        {l.scrisoareId && <Link className="underline" href={`/admin/scrisori/${l.scrisoareId}`}>Deschide moderarea standard</Link>}
                    </article>)}
                </details>)}
            </section>}
            {tab === "pontaj" && <section className={panel}><h2 className="text-lg font-semibold">Pontaj</h2>
                {v.workLogs.map(log=><div key={log.id} className="border rounded p-3 space-y-2 text-sm"><b>{log.day} · {duration(log.minutes)} · {statusLabels[log.status]}</b><p>{log.activity}</p>{log.reviewNote && <p>{log.reviewNote}</p>}
                    {log.status==="PENDING" && <VolunteerForm action={reviewVolunteerWork.bind(null,log.id)}>
                        <select name="status" required className={field}><option value="APPROVED">Aprobă</option><option value="REJECTED">Respinge</option></select>
                        <Area name="note" label="Observații (obligatorii la respingere)" required={false}/><button className={button}>Salvează decizia</button>
                    </VolunteerForm>}
                </div>)}
                {!v.workLogs.length && <p className="text-sm text-slate-500">Niciun pontaj.</p>}
                <p className="text-sm font-medium">Total aprobat: {duration(v.workLogs.filter(l=>l.status==="APPROVED").reduce((n,l)=>n+l.minutes,0))}</p>
            </section>}
            {tab === "documente" && <section className={panel}><h2 className="text-lg font-semibold">Documente și acces</h2>
                {["INVITED","ACTIVE"].includes(v.status) && <VolunteerForm action={suspendVolunteer.bind(null,v.id)}><button className="text-sm underline text-red-700">Suspendă accesul</button></VolunteerForm>}
                {v.signedConfirmedAt && ["ACTIVE","SUSPENDED"].includes(v.status) && <VolunteerForm action={completeVolunteer.bind(null,v.id)}><button className={button}>Încheie activitatea și blochează accesul la dosare</button></VolunteerForm>}
                {v.contractNumber && <a className="block underline text-sm" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Contract și anexe PDF</a>}
                {v.agreement?.mode!=="TEST" && v.status==="COMPLETED" && !v.certificate && <VolunteerForm action={issueVolunteerCertificate.bind(null,v.id)}>
                    <Field name="number" label="Număr unic certificat în registru" maxLength={80}/><Area name="skills" label="Aptitudini dobândite, validate de coordonator" maxLength={1500}/>
                    <button className={button}>Înregistrează și generează certificatul + raport</button>
                </VolunteerForm>}
                {v.certificate && <div className="text-sm space-y-2"><p>Nr. {v.certificate.number} · {duration(v.certificate.minutes)} · {v.certificate.revokedAt ? "Revocat" : "Înregistrat"}</p>
                    {!v.certificate.revokedAt && <><a className="block underline" href={`/api/voluntariat/document/${v.id}?kind=certificate`}>Descarcă PDF pentru semnare</a>
                    <Link className="block underline" href={`/verifica-voluntariat/${v.certificate.code}`}>Verifică numărul și codul</Link>
                    <VolunteerForm action={revokeVolunteerCertificate.bind(null,v.id)}><button className="text-red-700 underline">Revocă certificatul</button></VolunteerForm></>}
                </div>}
            </section>}
    </article>
}
