export function publicDonorLabel(name: string | null | undefined, anonymous: boolean) {
    if (anonymous) return "Anonim"
    const parts = (name ?? "").trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "Anonim"
    if (parts.length === 1) return parts[0]
    const initial = parts[parts.length - 1].charAt(0).toLocaleUpperCase("ro-RO")
    return `${parts[0]} ${initial}.`
}
