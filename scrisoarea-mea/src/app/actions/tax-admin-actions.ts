"use server"

import { requireAdmin } from "@/lib/auth"
import { archiveUnfiledForm230 } from "@/lib/form230-admin"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export async function removeUnfiledForm230(id: string, formData: FormData) {
    const admin = await requireAdmin()
    const removed = formData.get("notFiled") === "on" && await archiveUnfiledForm230(id, admin.id)
    if (!removed) redirect(`/admin/redirectionari/${encodeURIComponent(id)}?error=archive`)
    revalidatePath("/admin/redirectionari")
    redirect("/admin/redirectionari?archived=1")
}
