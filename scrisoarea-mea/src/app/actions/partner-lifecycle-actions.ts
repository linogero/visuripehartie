"use server"

import { requireAdmin } from "@/lib/auth"
import { deleteDisabledPartner, setPartnerDisabled } from "@/lib/partner-lifecycle"
import { cleanDeletedPartnerMedia } from "@/lib/partner-media-cleanup"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

const list = "/admin/partners"
function enforceWriteEnvironment() {
    if (process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "production") {
        throw new Error("Modificările sunt dezactivate în previzualizare.")
    }
}
function refreshPartnerSurfaces() {
    // Includes cached letter/category/sitemap pages and the admin/partner layouts.
    revalidatePath("/", "layout")
}

export async function changePartnerAccess(id: string, disable: boolean, form: FormData) {
    const admin = await requireAdmin()
    enforceWriteEnvironment()
    const detail = `${list}/${encodeURIComponent(id)}`
    if (form.get("confirm") !== "on" || !await setPartnerDisabled(id, admin.id, disable)) {
        redirect(`${detail}?error=protected`)
    }
    refreshPartnerSurfaces()
    redirect(`${list}?result=${disable ? "disabled" : "enabled"}`)
}

export async function removePartnerFromAdmin(id: string, form: FormData) {
    const admin = await requireAdmin()
    enforceWriteEnvironment()
    const detail = `${list}/${encodeURIComponent(id)}`
    if (form.get("confirm") !== "on" || form.get("word") !== "STERGE") redirect(`${detail}?action=delete&error=confirm`)
    const result = await deleteDisabledPartner(id, admin.id)
    if (result !== "deleted") redirect(`${detail}?action=delete&error=${result}`)
    refreshPartnerSurfaces()
    await cleanDeletedPartnerMedia(id).catch(() => 0)
    redirect(`${list}?result=deleted`)
}
