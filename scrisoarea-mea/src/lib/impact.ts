import "server-only"
import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { publicProofUrl } from "@/lib/impact-display"

const approvedProofWhere = { moderationStatus: "APPROVED" } satisfies Prisma.ProofMediaWhereInput

export const publicImpactWhere = {
    institution: { disabledAt: null },
    proofApproved: true,
    moderationStatus: { notIn: ["archived", "rejected", "draft", "pending_review"] },
    OR: [
        { moderationStatus: { in: ["fulfilled", "externally_fulfilled"] } },
        { status: { in: ["INCHIS", "LIVRAT", "EXTERN_FULFILLED"] } },
    ],
    proofs: { some: approvedProofWhere },
} satisfies Prisma.ScrisoareWhereInput

const select = {
    id: true,
    items: true,
    wishList: true,
    category: true,
    proofs: {
        where: approvedProofWhere,
        orderBy: { createdAt: "asc" },
        select: { id: true, url: true, type: true, createdAt: true },
    },
    fulfillmentClaims: {
        where: { status: { notIn: ["CANCELED", "EXPIRED"] }, outboundDeliveredAt: { not: null } },
        select: { outboundDeliveredAt: true },
        orderBy: { outboundDeliveredAt: "desc" },
        take: 1,
    },
    _count: { select: { donations: { where: { status: "SUCCEEDED" } } } },
} satisfies Prisma.ScrisoareSelect

export function isImpactTableMissing(error: unknown) {
    return error instanceof Error && (
        ("code" in error && error.code === "P2021") ||
        /no such table: (?:main\.)?ImpactAttribution\b/i.test(error.message)
    )
}

export async function getImpactAttributions(ids: string[]) {
    if (!ids.length) return []
    try {
        return await prisma.impactAttribution.findMany({
            where: { scrisoareId: { in: ids } },
            select: { scrisoareId: true, displayName: true, consentAt: true, deliveredAt: true },
        })
    } catch (error) {
        if (isImpactTableMissing(error)) return null
        throw error
    }
}

/** Count wishes, not proof files, using the same eligibility as the public gallery. */
export async function getVerifiedImpactCount(institutionId?: string) {
    const letters = await prisma.scrisoare.findMany({
        where: institutionId ? { ...publicImpactWhere, institutionId } : publicImpactWhere,
        select: { proofs: { where: approvedProofWhere, select: { url: true } } },
    })
    return letters.filter(letter => letter.proofs.some(proof => publicProofUrl(proof.url))).length
}

export async function getImpactEntries(id?: string) {
    const letters = await prisma.scrisoare.findMany({
        where: id ? { ...publicImpactWhere, id } : publicImpactWhere,
        select,
    })
    const attributions = await getImpactAttributions(letters.map(letter => letter.id))
    const byId = new Map((attributions || []).map(row => [row.scrisoareId, row]))
    return letters.flatMap(letter => {
        const proofs = letter.proofs.filter(media => publicProofUrl(media.url))
        if (!proofs.length) return []
        const credit = byId.get(letter.id)
        return [{
            id: letter.id,
            items: letter.items,
            wishList: letter.wishList,
            category: letter.category,
            proofs,
            deliveredAt: credit?.deliveredAt || letter.fulfillmentClaims[0]?.outboundDeliveredAt || null,
            proofAddedAt: proofs[0].createdAt,
            publicName: credit?.consentAt ? credit.displayName : null,
            namedConsent: !!credit?.consentAt,
            community: letter._count.donations > 1,
        }]
    }).sort((a, b) => (b.deliveredAt || b.proofAddedAt).getTime() - (a.deliveredAt || a.proofAddedAt).getTime())
}
