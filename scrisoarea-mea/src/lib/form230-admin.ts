import prisma from "@/lib/prisma"

export const FORM230_REMOVABLE = ["DRAFT", "SUBMITTED"] as const

export function canRemoveForm230(status: string) {
    return FORM230_REMOVABLE.some(candidate => candidate === status)
}

export async function archiveUnfiledForm230(id: string, adminId: string) {
    return prisma.$transaction(async tx => {
        const req = await tx.taxRedirectionRequest.findFirst({
            where: { id, type: "INDIVIDUAL_230", status: { in: [...FORM230_REMOVABLE] } },
            select: { status: true },
        })
        if (!req) return false
        const update = await tx.taxRedirectionRequest.updateMany({
            where: { id, type: "INDIVIDUAL_230", status: req.status },
            data: { status: "CANCELLED" },
        })
        if (update.count !== 1) return false
        await tx.actionLog.create({
            data: { actorId: adminId, actorType: "ADMIN", actionType: "FORM230_ARCHIVED",
                targetType: "TaxRedirectionRequest", targetId: id,
                metadata: JSON.stringify({ priorStatus: req.status, verifiedNotFiled: true }) },
        })
        return true
    })
}
