import prisma from "@/lib/prisma"

export const FORM230_REMOVABLE = ["DRAFT", "SUBMITTED"] as const

export function canRemoveForm230(status: string) {
    return FORM230_REMOVABLE.some(candidate => candidate === status)
}

export function canDeleteForm230(status: string) {
    return canRemoveForm230(status) || status === "CANCELLED"
}

function archiveMetadata(priorStatus: string) {
    return JSON.stringify({ priorStatus, verifiedNotFiled: true })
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
                metadata: archiveMetadata(req.status) },
        })
        return true
    })
}

export async function deleteUnfiledForm230(id: string, adminId: string) {
    return prisma.$transaction(async tx => {
        const req = await tx.taxRedirectionRequest.findFirst({
            where: { id, type: "INDIVIDUAL_230" },
            select: { status: true },
        })
        if (!req || !canDeleteForm230(req.status)) return false

        // Do not assume a historical CANCELLED record was never submitted.
        if (req.status === "CANCELLED") {
            const archive = await tx.actionLog.findFirst({
                where: {
                    targetType: "TaxRedirectionRequest", targetId: id,
                    actionType: "FORM230_ARCHIVED", actorType: "ADMIN",
                    metadata: { in: FORM230_REMOVABLE.map(archiveMetadata) },
                },
                select: { id: true },
            })
            if (!archive) return false
        }

        const deleted = await tx.taxRedirectionRequest.deleteMany({
            where: { id, type: "INDIVIDUAL_230", status: req.status },
        })
        if (deleted.count !== 1) return false
        await tx.actionLog.create({
            data: { actorId: adminId, actorType: "ADMIN", actionType: "FORM230_DELETED",
                targetType: "TaxRedirectionRequest", targetId: id,
                metadata: JSON.stringify({ priorStatus: req.status, verifiedNotFiled: true }) },
        })
        return true
    })
}
