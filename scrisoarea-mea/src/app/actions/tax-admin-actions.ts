"use server"

import { requireAdmin } from "@/lib/auth"
import { archiveUnfiledForm230, deleteUnfiledForm230 } from "@/lib/form230-admin"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export async function removeUnfiledForm230(id: string, formData: FormData) {
    const admin = await requireAdmin()
    const removed = formData.get("notFiled") === "on" && await archiveUnfiledForm230(id, admin.id)
    if (!removed) redirect(`/admin/redirectionari/${encodeURIComponent(id)}?error=archive`)
    revalidatePath("/admin/redirectionari")
    redirect("/admin/redirectionari?archived=1")
}

export async function permanentlyDeleteForm230(id: string, formData: FormData) {
    const admin = await requireAdmin()
    const confirmed = formData.get("notFiled") === "on" && formData.get("confirmation") === "STERGE"
    const deleted = confirmed && await deleteUnfiledForm230(id, admin.id)
    if (!deleted) redirect(`/admin/redirectionari/${encodeURIComponent(id)}?action=delete&error=delete`)
    revalidatePath("/admin/redirectionari")
    revalidatePath(`/admin/redirectionari/${id}`)
    redirect("/admin/redirectionari?deleted=1")
}
