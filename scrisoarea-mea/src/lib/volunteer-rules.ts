export function todayRomania() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
}

export function validDay(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value + "T00:00:00.000Z")
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

export function isVolunteerActive(v: { status: string; signedConfirmedAt: Date | null; startDate: string | null; endDate: string | null }, day = todayRomania()) {
    return v.status === "ACTIVE" && !!v.signedConfirmedAt && !!v.startDate && !!v.endDate && v.startDate <= day && day <= v.endDate
}


export function canReadVolunteerMedia(input: {
    publicApproved: boolean
    admin: boolean
    ownsActiveIntake: boolean
    verifiedLinkedPartner: boolean
}) {
    return input.publicApproved || input.admin || input.ownsActiveIntake || input.verifiedLinkedPartner
}
