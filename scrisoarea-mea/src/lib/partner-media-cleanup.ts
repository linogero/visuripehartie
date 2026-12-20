import prisma from "@/lib/prisma"
import { del } from "@vercel/blob"
import { managedMediaUrl, PARTNER_MEDIA_PENDING } from "@/lib/partner-lifecycle"

async function stillReferenced(url: string) {
    const related = [url, url + "?"]
    const starts = (field: string) => [{ [field]: related[0] }, { [field]: { startsWith: related[1] } }]
    const [letter, proof, institution, sponsor, user, claim] = await Promise.all([
        prisma.scrisoare.findFirst({ where: { OR: starts("originalImgUrl") }, select: { id: true } }),
        prisma.proofMedia.findFirst({ where: { OR: [...starts("url"), ...starts("thumbnailUrl")] }, select: { id: true } }),
        prisma.institution.findFirst({ where: { OR: starts("logoUrl") }, select: { id: true } }),
        prisma.sponsor.findFirst({ where: { OR: starts("logoUrl") }, select: { id: true } }),
        prisma.user.findFirst({ where: { OR: starts("image") }, select: { id: true } }),
        prisma.fulfillmentClaim.findFirst({ where: { OR: starts("awbFileUrl") }, select: { id: true } }),
    ])
    return Boolean(letter || proof || institution || sponsor || user || claim)
}

export async function cleanDeletedPartnerMedia(partnerId?: string, remove: (url: string) => Promise<void> = del) {
    const entries = await prisma.actionLog.findMany({
        where: { targetType: "Institution", targetId: partnerId, actionType: PARTNER_MEDIA_PENDING },
        orderBy: { createdAt: "asc" }, take: partnerId ? 5 : 20,
        select: { id: true, metadata: true },
    })
    let processed = 0
    await Promise.all(entries.map(async entry => {
        try {
            const url = managedMediaUrl(entry.metadata)
            if (!url) throw new Error("Unrecognized managed asset")
            const shared = await stillReferenced(url)
            if (!shared) await remove(url)
            await prisma.actionLog.updateMany({
                where: { id: entry.id, actionType: PARTNER_MEDIA_PENDING },
                data: { actionType: shared ? "PARTNER_MEDIA_RETAINED_SHARED" : "PARTNER_MEDIA_DELETED", metadata: null },
            })
            processed++
        } catch {
            // Leave retryable; never log a URL or override the external store credentials.
        }
    }))
    return processed
}
