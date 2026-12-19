import { parseWishlistItems } from "./letter-items"

export function publicProofUrl(value: string) {
    if (/placehold\.co|No\+Storage|text=Error/i.test(value)) return false
    if (/^\/uploads\/[\w./%-]+$/.test(value)) return true
    try {
        const url = new URL(value)
        return url.protocol === "https:" && !url.username && !url.password
    } catch { return false }
}

export function impactWish(items: string | null, wishList: string, category: string) {
    const names = [...new Set(parseWishlistItems(items).map(item => item.name))]
    const short = names.slice(0, 3).join(", ")
    if (short) return short + (names.length > 3 ? " și altele" : "")
    return wishList.trim().replace(/\s+/g, " ").slice(0, 160) || category || "Dorință îndeplinită"
}

export function impactCredit(name: string | null, namedConsent: boolean, community: boolean) {
    const publicName = namedConsent ? name?.trim() : ""
    if (publicName) return `Îndeplinită de ${publicName}`
    return community
        ? "Îndeplinită cu sprijinul comunității"
        : "Îndeplinită de un binefăcător anonim"
}

export function impactDate(value: Date) {
    return new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "long",
        timeZone: "Europe/Bucharest",
    }).format(value)
}
