import { getSession, requireAdmin } from "@/lib/auth"
import prisma from "@/lib/prisma"

import { isVolunteerActive } from "@/lib/volunteer-rules"
export { todayRomania, validDay, isVolunteerActive } from "@/lib/volunteer-rules"

export async function getVolunteer() {
    const session = await getSession()
    if (!session?.emailVerified) return null
    return prisma.volunteer.findFirst({ where: { userId: session.id, email: session.email.toLowerCase() } })
}

export async function requireActiveVolunteer() {
    const v = await getVolunteer()
    if (!v || !isVolunteerActive(v)) throw new Error("Acces voluntar inactiv.")
    return v
}

export async function requireVolunteerAdmin() {
    const admin = await requireAdmin()
    if (!admin.emailVerified) throw new Error("Email neverificat.")
    return admin
}

export function textField(form: FormData, key: string, max: number, required = true) {
    const value = form.get(key)
    const result = typeof value === "string" ? value.trim() : ""
    if ((required && !result) || result.length > max) throw new Error("Câmp invalid: " + key)
    return result
}

export function affirmation(form: FormData, key: string) {
    if (form.get(key) !== "on") throw new Error("Confirmarea este obligatorie.")
}
