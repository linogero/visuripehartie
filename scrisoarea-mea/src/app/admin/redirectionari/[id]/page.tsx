import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { notFound, redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import Link from "next/link"
import { canDeleteForm230, canRemoveForm230 } from "@/lib/form230-admin"
import { permanentlyDeleteForm230, removeUnfiledForm230 } from "@/app/actions/tax-admin-actions"

export default async function AdminRedirectionDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; action?: string }> }) {
    const session = await getSession()
    if (session?.role !== 'ADMIN') redirect('/login')

    const { id } = await params
    const req = await prisma.taxRedirectionRequest.findUnique({
        where: { id }
    })

    if (!req) notFound()
    const { error, action } = await searchParams
    const archiveAction = removeUnfiledForm230.bind(null, req.id)
    const deleteAction = permanentlyDeleteForm230.bind(null, req.id)
    const back = req.status === "CANCELLED" ? "/admin/redirectionari?view=archived" : "/admin/redirectionari"

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Detalii Cerere #{req.id.slice(0, 8)}</h1>
                <div className="flex gap-2">
                    <Button variant="outline" asChild>
                        <Link href={back}>Înapoi</Link>
                    </Button>
                </div>
            </div>

            {error === "archive" && <p role="alert" className="text-sm text-red-700">Cererea nu a fost arhivată. Verifică statusul și confirmarea.</p>}
            {req.type === "INDIVIDUAL_230" && canRemoveForm230(req.status) && action !== "delete" && (
                <Card id="arhivare" className="space-y-3 p-6">
                    <h2 className="font-bold">Scoate formularul din flux</h2>
                    <p className="text-sm text-slate-600">Pentru o cerere greșită sau duplicată. Cererea se arhivează și nu va intra în exporturile viitoare. Această acțiune nu retrage o cerere din SPV.</p>
                    <form action={archiveAction} className="space-y-3">
                        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="notFiled" required /> Am verificat că acest formular nu a fost depus la ANAF, inclusiv într-un centralizator.</label>
                        <Button type="submit" variant="outline">Arhivează formularul</Button>
                    </form>
                </Card>
            )}
            {req.type === "INDIVIDUAL_230" && canDeleteForm230(req.status) && action === "delete" && (
                <Card id="stergere" className="space-y-3 border-red-200 p-6">
                    <h2 className="font-bold">Șterge definitiv din site</h2>
                    <p className="text-sm text-slate-600">Formularul #{req.id.slice(0, 8)}, PDF-ul și semnătura vor fi eliminate din site. Acțiunea nu se poate anula și nu retrage date din ANAF sau din exporturile deja descărcate.</p>
                    {error === "delete" && <p role="alert" className="text-sm text-red-700">Formularul nu a fost șters. Verifică statusul și confirmarea. Un formular arhivat fără confirmarea inițială nu poate fi șters aici.</p>}
                    <form action={deleteAction} className="space-y-3">
                        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="notFiled" required /> Am verificat că acest formular nu a fost depus la ANAF, inclusiv într-un centralizator.</label>
                        <label className="block text-sm" htmlFor="delete-confirmation">Scrie STERGE pentru confirmare.</label>
                        <input id="delete-confirmation" name="confirmation" required pattern="STERGE" autoComplete="off" className="block rounded-md border px-3 py-2 text-sm" />
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" variant="destructive">Șterge definitiv</Button>
                            <Button asChild variant="outline"><Link href={back}>Renunță</Link></Button>
                        </div>
                    </form>
                </Card>
            )}
            {req.type === "INDIVIDUAL_230" && canDeleteForm230(req.status) && !action && (
                <Button asChild variant="ghost" className="text-red-700 hover:text-red-800">
                    <Link href={`/admin/redirectionari/${req.id}?action=delete#stergere`}>Șterge formularul</Link>
                </Button>
            )}

            <div className="grid gap-6 md:grid-cols-2">
                <Card className="p-6 space-y-4">
                    <h3 className="font-bold border-b pb-2">Identitate</h3>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Tip:</span>
                            <span className="font-medium">{req.type}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Nume / Companie:</span>
                            <span className="font-medium">{req.type === 'COMPANY_177' ? req.companyName : `${req.lastName} ${req.firstName}`}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">CNP / CUI:</span>
                            <span className="font-medium font-mono bg-slate-100 px-1 rounded">{req.cnp || req.cui}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Email:</span>
                            <span className="font-medium">{req.email}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Telefon:</span>
                            <span className="font-medium">{req.phone || '-'}</span>
                        </div>
                        {req.type === 'INDIVIDUAL_230' && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Adresa:</span>
                                <span className="font-medium text-right max-w-[200px]">{req.address}, {req.city}, {req.county}</span>
                            </div>
                        )}
                        {req.type === 'COMPANY_177' && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Suma:</span>
                                <span className="font-medium text-right">{req.amountRON?.toString()} RON</span>
                            </div>
                        )}
                        {req.type === 'COMPANY_177' && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Reprezentant:</span>
                                <span className="font-medium text-right">{req.contactName}</span>
                            </div>
                        )}
                    </div>
                </Card>

                <Card className="p-6 space-y-4">
                    <h3 className="font-bold border-b pb-2">Status & Documente</h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-slate-500 text-sm">Status Curent:</span>
                            <span className="font-bold">{req.status === "SUBMITTED" && req.type === "INDIVIDUAL_230" ? "Primit pe site" : req.status === "CANCELLED" ? "Arhivat" : req.status}</span>
                        </div>

                        <div className="flex flex-col gap-2">
                            {req.pdfUrl && (
                                <a href={req.pdfUrl} download={`Formular_${req.type}_${req.year}.pdf`} className="text-blue-600 hover:underline text-sm flex gap-2 items-center">
                                    📄 Descarcă Formular Generat
                                </a>
                            )}
                            {req.contractUrl && (
                                <a href={req.contractUrl} download={`Contract_${req.companyName}.pdf`} className="text-blue-600 hover:underline text-sm flex gap-2 items-center">
                                    📄 Descarcă Contract Sponsorizare (177)
                                </a>
                            )}
                        </div>

                        {req.signatureUrl && (
                            <div className="mt-4 border p-2 bg-slate-50">
                                <p className="text-xs text-slate-400 mb-2">Semnătură:</p>
                                <img src={req.signatureUrl} alt="Semnatura" className="max-h-24 object-contain" />
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    )
}
