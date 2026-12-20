import prisma from "@/lib/prisma"
import { notFound } from "next/navigation"
import { PartnerEditForm } from "@/components/admin/partner-edit-form"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { inspectPartnerLifecycle, protectedInstitution } from "@/lib/partner-lifecycle"
import { changePartnerAccess, removePartnerFromAdmin } from "@/app/actions/partner-lifecycle-actions"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export default async function AdminPartnerEditPage({ params, searchParams }: {
    params: Promise<{ id: string }>; searchParams: Promise<{ action?: string; error?: string }>
}) {
    await requireAdmin()
    const { action, error } = await searchParams
    const { id } = await params
    const partner = await prisma.institution.findUnique({
        where: { id }
    })

    if (!partner) notFound()
    const builtIn = protectedInstitution(partner)
    const snapshot = !builtIn && action ? await inspectPartnerLifecycle(id) : null
    const disable = action === "disable"
    const activeChange = snapshot && (disable ? !partner.disabledAt : action === "enable" && !!partner.disabledAt)
    const deletionBlocked = !partner.disabledAt || !!snapshot?.hasHistory || !!snapshot?.sharedAccounts

    return (
        <div className="container mx-auto py-12 px-4">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <Link href="/admin/partners" className="text-sm text-slate-500 hover:text-slate-900">&larr; Înapoi la listă</Link>
                    <h1 className="text-2xl font-bold mt-1">Editare Profil Public: {partner.name}</h1>
                </div>
                {partner.slug && partner.verified && !partner.disabledAt && (
                    <Link href={`/partener/${partner.slug}`} target="_blank" className="text-blue-600 text-sm hover:underline">
                        Vezi pagina live &rarr;
                    </Link>
                )}
            </div>

            {!builtIn && (
                <Card id="administrare" className="mb-6 space-y-3 p-5">
                    <h2 className="font-semibold">Administrarea partenerului</h2>
                    <p className="text-sm">Stare: {partner.disabledAt ? "Dezactivat" : partner.verified ? "Aprobat" : "În așteptare"}</p>
                    {error && <p role="alert" className="text-sm text-red-700">Acțiunea nu a fost aplicată. Verifică starea partenerului, istoricul și confirmarea.</p>}
                    {snapshot && <p className="text-sm text-slate-600">{snapshot.institution._count.scrisori} scrisori · {snapshot.media} dovezi · {snapshot.updates} actualizări · {snapshot.institution._count.users} conturi</p>}
                    {activeChange && (
                        <form className="space-y-3" action={changePartnerAccess.bind(null, id, disable)}>
                            <p className="text-sm text-slate-600">{disable
                                ? "Profilul, scrisorile, dovezile și actualizările dispar din paginile publice. Accesul la portal și donațiile noi se opresc. Plățile deja inițiate pot fi finalizate, iar istoricul rămâne în admin."
                                : "Accesul și afișarea revin conform aprobării anterioare. Scrisorile arhivate sau neaprobate nu sunt reactivate prin această acțiune."}</p>
                            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required /> Confirm {disable ? "dezactivarea" : "reactivarea"} partenerului.</label>
                            <Button type="submit" variant={disable ? "destructive" : "default"}>{disable ? "Confirmă dezactivarea" : "Confirmă reactivarea"}</Button>
                        </form>
                    )}
                    {action === "delete" && snapshot && (
                        deletionBlocked ? <p className="text-sm text-amber-800">{!partner.disabledAt
                            ? "Dezactivează mai întâi partenerul."
                            : snapshot.hasHistory
                                ? `Ștergerea este blocată pentru a păstra istoricul: ${snapshot.donations} donații, ${snapshot.reservations} rezervări, ${snapshot.gifts} preluări, ${snapshot.funds} mișcări de fond, ${snapshot.raised} scrisori cu sume înregistrate. Partenerul poate rămâne dezactivat.`
                                : "Cel puțin un cont este folosit și pentru alt rol sau are istoric separat. Partenerul poate rămâne dezactivat."}</p>
                            : <form className="space-y-3" action={removePartnerFromAdmin.bind(null, id)}>
                                <p className="text-sm text-slate-600">Se șterg profilul, conturile dedicate, scrisorile, dovezile și actualizările asociate. Fișierele dedicate sunt eliminate din stocarea site-ului; copiile externe și fișierele comune nu sunt șterse.</p>
                                <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required /> Confirm ștergerea definitivă a partenerului și a datelor asociate.</label>
                                <label className="block text-sm" htmlFor="partner-delete-word">Scrie STERGE pentru confirmare.</label>
                                <input id="partner-delete-word" name="word" required pattern="STERGE" autoComplete="off" className="block rounded border px-3 py-2 text-sm" />
                                <Button type="submit" variant="destructive">Șterge definitiv</Button>
                            </form>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline"><Link href={`?action=${partner.disabledAt ? "enable" : "disable"}#administrare`}>{partner.disabledAt ? "Reactivează" : "Dezactivează"}</Link></Button>
                        {partner.disabledAt && <Button asChild size="sm" variant="ghost" className="text-red-700"><Link href="?action=delete#administrare">Șterge</Link></Button>}
                    </div>
                </Card>
            )}

            <PartnerEditForm partner={partner} />
        </div>
    )
}
