import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { INDIVIDUAL_CASES_PARTNER_EMAIL, isIndividualCasesProfile } from "@/lib/individual-cases-partner"

type Db = Prisma.TransactionClient
export const PARTNER_MEDIA_PENDING = "PARTNER_MEDIA_DELETE_PENDING"

export function protectedInstitution(inst: { profileKind?: string | null; contactEmail?: string | null; cui?: string | null }) {
    return isIndividualCasesProfile(inst.profileKind)
        || inst.contactEmail?.trim().toLowerCase() === INDIVIDUAL_CASES_PARTNER_EMAIL
        || inst.cui?.trim().replace(/^RO\s*/i, "") === "55406686"
}

export function managedMediaUrl(value?: string | null): string | null {
    if (!value) return null
    try {
        const url = new URL(value)
        const generatedPath = /^\/(?:letters|proofs|uploads)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:[.-][^/]+)$/i
        if (url.protocol !== "https:" || url.port || url.username || url.password
            || !/^[a-z0-9]+\.(?:public|private)\.blob\.vercel-storage\.com$/i.test(url.hostname)
            || !generatedPath.test(url.pathname) || /%2f|%5c/i.test(url.pathname)) return null
        return `${url.origin}${url.pathname}`
    } catch { return null }
}

const letterScope = (id: string) => ({ institutionId: id })
const linkedScope = (id: string) => ({ scrisoare: { institutionId: id } })

const institutionFields = {
    id: true, name: true, publicName: true, slug: true, verified: true, disabledAt: true,
    profileKind: true, contactEmail: true, cui: true, logoUrl: true,
    _count: { select: { scrisori: true, users: true } },
} satisfies Prisma.InstitutionSelect

export async function inspectPartnerLifecycle(id: string, db: Db = prisma) {
    const institution = await db.institution.findUnique({ where: { id }, select: institutionFields })
    if (!institution) return null
    const scope = linkedScope(id)
    const [donations, reservations, gifts, funds, raised, media, updates, accounts] = await Promise.all([
        db.donation.count({ where: scope }),
        db.reservation.count({ where: scope }),
        db.fulfillmentClaim.count({ where: scope }),
        db.fundTransaction.count({ where: { OR: [
            { sourceLetter: { institutionId: id } }, { destinationLetter: { institutionId: id } },
        ] } }),
        db.scrisoare.count({ where: { institutionId: id, collectedAmount: { not: 0 } } }),
        db.proofMedia.count({ where: scope }),
        db.update.count({ where: scope }),
        db.user.findMany({ where: { institutionId: id }, select: { id: true, email: true, role: true, sponsorProfile: { select: { userId: true } } } }),
    ])
    const users = accounts.map(u => u.id)
    const emails = accounts.map(u => u.email.toLowerCase())
    const sharedAccounts = accounts.some(a => a.role !== "PARTNER" || a.sponsorProfile !== null) || (users.length > 0 && Boolean(
        await db.volunteer.findFirst({ where: { OR: [{ userId: { in: users } }, { email: { in: emails } }] }, select: { id: true } })
        || await db.donation.findFirst({ where: { OR: [{ payerUserId: { in: users } }, { donorEmail: { in: emails } }] }, select: { id: true } })
        || await db.monthlySubscription.findFirst({ where: { donorEmail: { in: emails } }, select: { id: true } })
        || await db.fulfillmentClaim.findFirst({ where: { donorEmail: { in: emails } }, select: { id: true } })
    ))
    return {
        institution, users, emails, media, updates, donations, reservations, gifts, funds, raised, sharedAccounts,
        hasHistory: donations + reservations + gifts + funds + raised > 0,
    }
}

export async function setPartnerDisabled(id: string, actorId: string, disable: boolean) {
    return prisma.$transaction(async tx => {
        const inst = await tx.institution.findUnique({ where: { id }, select: institutionFields })
        if (!inst || protectedInstitution(inst) || Boolean(inst.disabledAt) === disable) return false
        const update = await tx.institution.updateMany({
            where: { id, disabledAt: inst.disabledAt }, data: { disabledAt: disable ? new Date() : null },
        })
        if (update.count !== 1) return false
        if (disable) await tx.session.deleteMany({ where: { user: { institutionId: id, role: "PARTNER" } } })
        await tx.actionLog.create({ data: {
            actorId, actorType: "ADMIN", targetId: id, targetType: "Institution",
            actionType: disable ? "PARTNER_DISABLED" : "PARTNER_REACTIVATED",
            metadata: JSON.stringify({ letters: inst._count.scrisori, accounts: inst._count.users }),
        } })
        return true
    })
}

/** Only delete a suspended institution with no payment/fulfilment history and no shared identity. */
export async function deleteDisabledPartner(id: string, actorId: string) {
    return prisma.$transaction(async tx => {
        const snapshot = await inspectPartnerLifecycle(id, tx)
        if (!snapshot) return "missing"
        const { institution, hasHistory, sharedAccounts, emails } = snapshot
        if (!institution.disabledAt || protectedInstitution(institution)) return "protected"
        if (hasHistory) return "history"
        if (sharedAccounts) return "shared"
        const letters = await tx.scrisoare.findMany({ where: letterScope(id), select: {
            id: true, originalImgUrl: true, proofs: { select: { url: true, thumbnailUrl: true } },
        } })
        const assets = [...new Set([institution.logoUrl, ...letters.flatMap(letter => [
            letter.originalImgUrl, ...letter.proofs.flatMap(proof => [proof.url, proof.thumbnailUrl]),
        ])].map(managedMediaUrl).filter((url): url is string => url !== null))]
        const letterIds = letters.map(letter => letter.id)
        // The imported intake is a second copy of this letter/image; volunteer reports and contracts are not partner-owned.
        if (letterIds.length) {
            await tx.volunteerLetterIntake.deleteMany({ where: { scrisoareId: { in: letterIds } } })
            await tx.impactAttribution.deleteMany({ where: linkedScope(id) })
            await tx.update.deleteMany({ where: linkedScope(id) })
            await tx.proofMedia.deleteMany({ where: linkedScope(id) })
            await tx.scrisoare.deleteMany({ where: letterScope(id) })
        }
        if (emails.length) await tx.verification.deleteMany({ where: { identifier: { in: emails } } })
        // Better Auth removes Account and Session via cascading foreign keys.
        await tx.user.deleteMany({ where: { institutionId: id, role: "PARTNER" } })
        await tx.institution.delete({ where: { id, disabledAt: institution.disabledAt } })
        await tx.actionLog.create({ data: {
            actorId, actorType: "ADMIN", targetType: "Institution", targetId: id,
            actionType: "PARTNER_DELETED",
            metadata: JSON.stringify({ letters: letters.length, accounts: snapshot.users.length, proofs: snapshot.media }),
        } })
        // Keep retryable per-file work, committed with the DB deletion before touching external storage.
        for (const url of assets) await tx.actionLog.create({ data: {
            actorId, actorType: "ADMIN", targetType: "Institution", targetId: id,
            actionType: PARTNER_MEDIA_PENDING, metadata: url,
        } })
        return "deleted"
    })
}
