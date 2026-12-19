import Link from "next/link"
import prisma from "@/lib/prisma"
import { requireVolunteerAdmin, todayRomania } from "@/lib/volunteer-access"
import { inviteVolunteer, prepareVolunteer, activateVolunteer, suspendVolunteer, completeVolunteer, reviewVolunteerWork, rejectVolunteerLetter, importVolunteerLetter, issueVolunteerCertificate, revokeVolunteerCertificate, verifyOutreachInstitution, linkOutreachPartner } from "@/app/actions/volunteer-actions"
import { VolunteerForm } from "@/components/volunteer/form"
import { Area, Confirm, Field, button, contactLabels, duration, field, panel, statusLabels } from "@/components/volunteer/fields"
import { getSponsorshipBeneficiary } from "@/lib/sponsorship/beneficiary"

export const dynamic = "force-dynamic"

export default async function AdminVolunteersPage() {
    await requireVolunteerAdmin()
    const [volunteers, institutions] = await Promise.all([
        prisma.volunteer.findMany({ orderBy: { createdAt: "desc" }, include: {
            certificate: true, workLogs: {orderBy:{day:"desc"}},
            outreaches: {orderBy:{createdAt:"desc"}, include: { letters: { select: {
                id:true, childAlias:true, childAge:true, story:true, wishList:true, authorization:true, status:true, reviewNote:true, scrisoareId:true,
            } } } }
        } }),
        prisma.institution.findMany({select:{id:true,name:true,cui:true,verified:true,contactEmail:true,_count:{select:{users:true}}},orderBy:{name:"asc"}}),
    ])
    const host = getSponsorshipBeneficiary()
    return <div className="space-y-6 max-w-5xl">
        <header><h1 className="text-2xl font-bold">Voluntari</h1><p className="text-sm text-slate-600">Registru, contacte instituționale, scrisori private, pontaj și documente.</p></header>
        <div className="grid gap-3 sm:grid-cols-3">
            <div className={panel}><span className="text-sm text-slate-500">În registru</span><p className="font-bold text-2xl">{volunteers.length}</p></div>
            <div className={panel}><span className="text-sm text-slate-500">Activi</span><p className="font-bold text-2xl">{volunteers.filter(v=>v.status==="ACTIVE").length}</p></div>
            <div className={panel}><span className="text-sm text-slate-500">Scrisori în verificare</span><p className="font-bold text-2xl">{volunteers.reduce((n,v)=>n+v.outreaches.flatMap(o=>o.letters).filter(l=>l.status==="PENDING").length,0)}</p></div>
        </div>
        <section className={panel}><h2 className="text-lg font-semibold">Înregistrează invitația</h2>
            <VolunteerForm action={inviteVolunteer}>
                <div className="grid gap-3 sm:grid-cols-2"><Field name="name" label="Nume complet" maxLength={150}/><Field name="email" label="Email" type="email" maxLength={254}/></div>
                <p className="text-sm text-slate-600">Trimite manual linkul /voluntariat. Persoana își creează contul standard și confirmă emailul. Accesul se activează doar după contract.</p>
                <button className={button}>Adaugă în registru</button>
            </VolunteerForm>
        </section>
        {volunteers.map(v => <details className={panel} key={v.id}>
            <summary className="cursor-pointer font-semibold">{v.name} · {statusLabels[v.status]} · {v.outreaches.length} contacte</summary>
            <div className="text-sm text-slate-600">{v.email} · {v.contractNumber || "Contract neînregistrat"} · {v.startDate || "?"} – {v.endDate || "?"}</div>
            {v.status==="INVITED" && <>
                <VolunteerForm action={prepareVolunteer.bind(null,v.id)} className="border rounded-lg p-4">
                    <h3 className="font-semibold">Contract și anexe</h3>
                    <p className="text-sm">Completează datele necesare. Nu încărca copii de acte. Verifică modelul și semnează documentele în afara aplicației.</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field name="identification" label="Date de identificare ale voluntarului (strict necesare)" value={v.identification} maxLength={200}/>
                        <Field name="contractNumber" label="Număr contract în registru" value={v.contractNumber} maxLength={60}/>
                        <Field name="contractDate" label="Data înregistrării" type="date" value={v.contractDate || todayRomania()}/>
                        <Field name="startDate" label="Început activitate" type="date" value={v.startDate}/>
                        <Field name="endDate" label="Final activitate" type="date" value={v.endDate}/>
                        <Field name="coordinator" label="Coordonator desemnat" value={v.coordinator} maxLength={150}/>
                        <Field name="representative" label="Reprezentant legal" value={v.representative} maxLength={150}/>
                        <Field name="hostName" label="Denumire legală organizație" value={v.hostName || host.name} maxLength={180}/>
                        <Field name="hostCui" label="CUI organizație" value={v.hostCui || host.cif} maxLength={30}/>
                        <Field name="hostAddress" label="Sediu legal complet" value={v.hostAddress || ""} maxLength={250}/>
                    </div>
                    <button className={button}>Salvează datele contractului</button>
                </VolunteerForm>
                {v.contractNumber && <div className="border rounded-lg p-4 space-y-3">
                    <a className="underline" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Descarcă proiectul de contract și anexe PDF</a>
                    <VolunteerForm action={activateVolunteer.bind(null,v.id)}>
                        <Confirm name="signed">Am verificat identitatea/capacitatea voluntarului, am înregistrat contractul semnat și anexele, am predat exemplarul, am desemnat coordonatorul și am făcut instruirea de securitate/confidențialitate.</Confirm>
                        <button className={button}>Activează accesul</button>
                    </VolunteerForm>
                </div>}
            </>}
            {["INVITED","ACTIVE"].includes(v.status) && <VolunteerForm action={suspendVolunteer.bind(null,v.id)}><button className="text-sm underline text-red-700">Suspendă accesul</button></VolunteerForm>}
            {v.signedConfirmedAt && ["ACTIVE","SUSPENDED"].includes(v.status) && <VolunteerForm action={completeVolunteer.bind(null,v.id)}><button className={button}>Încheie activitatea și blochează accesul la dosare</button></VolunteerForm>}
            <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">Contacte și scrisori</h3>
                {v.outreaches.length===0 && <p className="text-sm text-slate-500">Niciun contact.</p>}
                {v.outreaches.map(o => <details key={o.id} className="border rounded-lg p-3 space-y-3">
                    <summary className="cursor-pointer font-medium">{o.name} · {contactLabels[o.contactStatus]} · {o.letters.length} scrisori</summary>
                    <p className="text-sm">CUI {o.cui} · {o.city}, {o.county} · {o.contactName} · {o.contactEmail} · {o.contactPhone}</p><p className="text-sm">{o.notes}</p>
                    {!institutions.some(i=>i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui) && o.contactStatus==="CONFIRMED" && <div className="border rounded p-3 space-y-3">
                        <p className="text-sm text-amber-800">CUI nou. Administratorul poate înregistra instituția dacă a confirmat independent identitatea juridică și reprezentantul autorizat. Nu este necesar ca voluntarul să creeze cont în numele instituției.</p>
                        <VolunteerForm action={verifyOutreachInstitution.bind(null,o.id)}>
                            <div className="grid gap-3 sm:grid-cols-2"><Field name="legalName" label="Denumire legală verificată" value={o.name}/><Field name="publicName" label="Denumire publică aprobată" value={o.name}/>
                            <Field name="address" label="Sediu legal (privat)"/><Field name="representativeRole" label="Funcție reprezentant autorizat"/></div>
                            <label className="block text-sm">Tip instituție<select name="institutionType" className={field} required><option value="CENTRU_PLASAMENT">Centru de plasament</option><option value="CASA_DE_COPII">Casă de copii</option><option value="ORFELINAT">Orfelinat</option><option value="ONG">ONG</option><option value="FUNDATIE">Fundație</option><option value="ALTUL">Altul / DGASPC</option></select></label>
                            <Confirm name="verified">Am verificat CUI-ul, datele de contact oficiale și autoritatea reprezentantului, independent de voluntar.</Confirm>
                            <button className={button}>Înregistrează instituția verificată</button>
                        </VolunteerForm>
                    </div>}
                    {institutions.filter(i=>i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui).map(i=><div key={i.id} className="rounded border p-3 text-sm space-y-2">
                        <p>{i.name} · {i.verified ? "Verificată" : "În verificare"}</p>
                        {!i.verified && <Link className="underline" href="/admin/partners">Verifică în Parteneri</Link>}
                        {i.verified && !i._count.users && i.contactEmail && <VolunteerForm action={linkOutreachPartner.bind(null,i.id)}>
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
                            <VolunteerForm action={importVolunteerLetter.bind(null,l.id)}>
                                <label className="block text-sm">Instituție verificată<select name="institutionId" required className={field}><option value="">Alege instituția</option>{institutions.filter(i=>i.verified && i.cui?.replace(/^RO\s*/i,"").replace(/\s/g,"")===o.cui).map(i=><option key={i.id} value={i.id}>{i.name} · {i.cui}</option>)}</select></label>
                                <Confirm name="verified">Am verificat independent instituția și autorizarea; imaginea și textul sunt anonimizate, eligibile pentru moderare.</Confirm>
                                <button className={button}>Importă în moderare (nu publică)</button>
                            </VolunteerForm>
                            <VolunteerForm action={rejectVolunteerLetter.bind(null,l.id)}><Area name="note" label="Motivul respingerii"/><button className="text-sm text-red-700 underline">Respinge și elimină scanul privat</button></VolunteerForm>
                        </>}
                        {l.reviewNote && <p className="text-sm">{l.reviewNote}</p>}
                        {l.scrisoareId && <Link className="underline" href={`/admin/scrisori/${l.scrisoareId}`}>Deschide moderarea standard</Link>}
                    </article>)}
                </details>)}
            </section>
            <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">Pontaj</h3>
                {v.workLogs.map(log=><div key={log.id} className="border rounded p-3 space-y-2 text-sm"><b>{log.day} · {duration(log.minutes)} · {statusLabels[log.status]}</b><p>{log.activity}</p>{log.reviewNote && <p>{log.reviewNote}</p>}
                    {log.status==="PENDING" && <VolunteerForm action={reviewVolunteerWork.bind(null,log.id)}>
                        <select name="status" required className={field}><option value="APPROVED">Aprobă</option><option value="REJECTED">Respinge</option></select>
                        <Area name="note" label="Observații (obligatorii la respingere)" required={false}/><button className={button}>Salvează decizia</button>
                    </VolunteerForm>}
                </div>)}
                {!v.workLogs.length && <p className="text-sm text-slate-500">Niciun pontaj.</p>}
                <p className="text-sm font-medium">Total aprobat: {duration(v.workLogs.filter(l=>l.status==="APPROVED").reduce((n,l)=>n+l.minutes,0))}</p>
            </section>
            <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">Documente</h3>
                {v.contractNumber && <a className="block underline text-sm" href={`/api/voluntariat/document/${v.id}?kind=contract`}>Contract și anexe PDF (model)</a>}
                {v.status==="COMPLETED" && !v.certificate && <VolunteerForm action={issueVolunteerCertificate.bind(null,v.id)}>
                    <Field name="number" label="Număr unic certificat în registru" maxLength={80}/><Area name="skills" label="Aptitudini dobândite, validate de coordonator" maxLength={1500}/>
                    <button className={button}>Înregistrează și generează certificatul + raport</button>
                </VolunteerForm>}
                {v.certificate && <div className="text-sm space-y-2"><p>Nr. {v.certificate.number} · {duration(v.certificate.minutes)} · {v.certificate.revokedAt ? "Revocat" : "Înregistrat"}</p>
                    {!v.certificate.revokedAt && <><a className="block underline" href={`/api/voluntariat/document/${v.id}?kind=certificate`}>Descarcă PDF pentru semnare</a>
                    <Link className="block underline" href={`/verifica-voluntariat/${v.certificate.code}`}>Verifică numărul și codul</Link>
                    <VolunteerForm action={revokeVolunteerCertificate.bind(null,v.id)}><button className="text-red-700 underline">Revocă certificatul</button></VolunteerForm></>}
                </div>}
            </section>
        </details>)}
    </div>
}
