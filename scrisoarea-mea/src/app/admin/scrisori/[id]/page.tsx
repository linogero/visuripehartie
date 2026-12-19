import { getImpactAttributions } from "@/lib/impact"
import { saveImpactAttribution } from "@/app/actions/impact-actions"
import prisma from "@/lib/prisma"
import { notFound } from "next/navigation"
import { parseWishlistItems, sumSubmittedEstimates } from "@/lib/letter-items"
import { publicTargetAmount } from "@/lib/letter-moderation"
import AdminLetterModerationForm from "./moderation-form"
import { ExternalFulfillmentPanel } from "@/components/admin/external-fulfillment-panel"

export default async function AdminScrisoareDetail({
    params,
}: {
    params: Promise<{ id: string }>
}) {
    const { id } = await params
    const letter = await prisma.scrisoare.findUnique({
        where: { id },
        include: { institution: true },
    })

    if (!letter) notFound()

    const credits = await getImpactAttributions([id])
    const credit = credits?.[0]
    const items = parseWishlistItems(letter.items)
    const submittedTarget =
        Number(letter.submittedTargetAmount) || sumSubmittedEstimates(items)
    const target = publicTargetAmount(letter)
    const collected = Number(letter.collectedAmount)

    return (
        <div className="space-y-6">
            <ExternalFulfillmentPanel
                preview={{
                    id: letter.id,
                    childFirstName: letter.childFirstName,
                    institutionName:
                        letter.institution.publicName || letter.institution.name,
                    target,
                    collected,
                    alreadyExternallyFulfilled:
                        letter.moderationStatus === "externally_fulfilled" ||
                        letter.status === "EXTERN_FULFILLED" ||
                        Boolean(letter.externallyFulfilledAt),
                    isFullyFunded: collected >= target && collected > 0,
                }}
            />
            {credits !== null && (
                <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="font-semibold text-slate-900">Ce apare public pe pagina Impact</h2>
                    <p className="text-sm text-slate-600">
                        Completează numele doar dacă ai verificat cine a îndeplinit dorința și ai acordul persoanei să îl publici.
                        Lasă câmpul gol pentru afișare anonimă. Datele de plată nu sunt folosite la atribuire.
                    </p>
                    <form action={saveImpactAttribution.bind(null, id)} className="flex flex-wrap items-end gap-3">
                        <label className="grid gap-1 text-sm">
                            Numele public al binefăcătorului
                            <input name="displayName" maxLength={100} defaultValue={credit?.displayName || ""} className="rounded border border-slate-300 px-3 py-2" />
                        </label>
                        <label className="grid gap-1 text-sm">
                            Data livrării confirmate
                            <input name="deliveredAt" type="date" defaultValue={credit?.deliveredAt?.toISOString().slice(0, 10) || ""} className="rounded border border-slate-300 px-3 py-2" />
                        </label>
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                            <input name="permission" type="checkbox" defaultChecked={!!credit?.consentAt} /> Am acordul de publicare a numelui
                        </label>
                        <button className="rounded bg-teal-900 px-4 py-2 text-sm font-medium text-white">Salvează</button>
                    </form>
                </section>
            )}
            <AdminLetterModerationForm
                letter={{
                    id: letter.id,
                    childFirstName: letter.childFirstName,
                    childAge: letter.childAge,
                    childStory: letter.childStory,
                    category: letter.category,
                    partnerNotes: letter.partnerNotes,
                    adminNotes: letter.adminNotes,
                    originalImgUrl: letter.originalImgUrl,
                    mediaType: letter.mediaType,
                    publicCode: letter.publicCode,
                    moderationStatus: letter.moderationStatus,
                    submittedTargetAmount: submittedTarget,
                    approvedTargetAmount:
                        letter.approvedTargetAmount != null
                            ? Number(letter.approvedTargetAmount)
                            : null,
                    createdAt: letter.createdAt.toISOString(),
                    items,
                    institution: {
                        name: letter.institution.name,
                        cui: letter.institution.cui || "",
                        contactName: letter.institution.contactName,
                        contactEmail: letter.institution.contactEmail,
                    },
                }}
            />
        </div>
    )
}
