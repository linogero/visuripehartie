"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import prisma from "@/lib/prisma"

export async function saveImpactAttribution(id: string, data: FormData) {
    await requireAdmin()
    const displayName = String(data.get("displayName") || "").trim().replace(/\s+/g, " ")
    const date = String(data.get("deliveredAt") || "")
    if (displayName.length > 100 || (displayName && data.get("permission") !== "on")) {
        throw new Error("Numele public necesită acordul explicit al binefăcătorului.")
    }

    const deliveredAt = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + "T12:00:00Z") : null
    if (date && (!deliveredAt || !Number.isFinite(deliveredAt.getTime()) || deliveredAt.toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10))) {
        throw new Error("Introdu o dată de livrare validă, care să nu fie în viitor.")
    }

    const values = {
        displayName: displayName || null,
        consentAt: displayName ? new Date() : null,
        deliveredAt,
    }
    await prisma.impactAttribution.upsert({
        where: { scrisoareId: id },
        create: { scrisoareId: id, ...values },
        update: values,
    })
    revalidatePath("/impact")
    revalidatePath(`/impact/${id}`)
    revalidatePath(`/admin/scrisori/${id}`)
}
