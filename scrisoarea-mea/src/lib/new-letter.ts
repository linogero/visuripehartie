import { Prisma } from "@prisma/client"

/** A letter keeps the Nou tag for two weeks after it is created. */
export const NEW_LETTER_DAYS = 14

/**
 * Complete and closed letters lose the tag immediately, even inside the window.
 * Later fulfillment statuses count as complete or closed as well.
 */
export const COMPLETE_OR_CLOSED_STATUSES = [
    "FINANTAT",
    "IN_ACHIZITIE",
    "LIVRAT",
    "INCHIS",
    "FINALIZAT",
    "EXTERN_FULFILLED",
] as const

const CLOSED_MODERATION = ["fulfilled", "externally_fulfilled", "archived"] as const

export function newLetterSince(now = new Date()) {
    return new Date(now.getTime() - NEW_LETTER_DAYS * 24 * 60 * 60 * 1000)
}

export function isNewLetter(
    letter: {
        createdAt?: Date | string | null
        status?: string | null
        moderationStatus?: string | null
        externallyFulfilledAt?: Date | string | null
    },
    now = new Date()
) {
    if (!letter.createdAt) return false
    const created = new Date(letter.createdAt)
    if (Number.isNaN(created.getTime())) return false
    if (created.getTime() < newLetterSince(now).getTime()) return false
    if (letter.status && (COMPLETE_OR_CLOSED_STATUSES as readonly string[]).includes(letter.status)) return false
    if (letter.moderationStatus && (CLOSED_MODERATION as readonly string[]).includes(letter.moderationStatus)) return false
    if (letter.externallyFulfilledAt) return false
    return true
}

/** Public query for the Noi filter. Combined with the public wishlist. */
export function newLettersWhere(now = new Date()): Prisma.ScrisoareWhereInput {
    return {
        createdAt: { gte: newLetterSince(now) },
        status: { notIn: [...COMPLETE_OR_CLOSED_STATUSES] },
        moderationStatus: { notIn: [...CLOSED_MODERATION] },
        externallyFulfilledAt: null,
    }
}
