import { logoutAdmin } from "@/app/actions/auth-actions"
import { AdminLogoutButton } from "@/components/admin/admin-logout-button"
import { getSession } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { headers } from "next/headers"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const headersList = await headers()
    const pathname = headersList.get("x-pathname") || ""

    if (pathname === "/admin/login") {
        return <>{children}</>
    }

    const session = await getSession()
    if (!session) redirect("/admin/login")
    if (session.role !== "ADMIN") redirect("/admin/login?error=AccessDenied")

    return (
        <div className="min-h-screen bg-neutral-100 lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="bg-neutral-900 text-white p-3 lg:p-6 flex flex-col gap-2 lg:gap-6">
                <div className="font-bold text-xl tracking-tight">AdminPanel</div>
                <nav aria-label="Meniu administrare" className="flex flex-wrap gap-1 text-sm lg:flex-col lg:gap-2 lg:text-base">
                    <Link href="/admin/scrisori" className="p-2 hover:bg-neutral-800 rounded">
                        Scrisori
                    </Link>
                    <Link href="/admin/partners" className="p-2 hover:bg-neutral-800 rounded">
                        Parteneri
                    </Link>
                    <Link href="/admin/redirectionari" className="p-2 hover:bg-neutral-800 rounded">
                        Redirecționări
                    </Link>
                    <Link href="/admin/proofs" className="p-2 hover:bg-neutral-800 rounded">
                        Dovezi
                    </Link>
                    <Link href="/admin/voluntari" className="p-2 hover:bg-neutral-800 rounded">
                        Voluntari
                    </Link>
                    <Link href="/admin/echipa" className="p-2 hover:bg-neutral-800 rounded">
                        Echipă
                    </Link>
                    <Link href="/admin/fond" className="p-2 hover:bg-neutral-800 rounded">
                        Fondul pentru alte dorințe
                    </Link>
                    <Link
                        href="/admin/stats"
                        className="p-2 hover:bg-neutral-800 rounded opacity-50 cursor-not-allowed"
                    >
                        Statistici
                    </Link>
                </nav>
                <div className="mt-auto hidden lg:block">
                    <div className="text-xs text-neutral-500 mb-2">{session.email}</div>
                    <form action={logoutAdmin}>
                        <button className="text-sm underline hover:text-neutral-300">Ieșire</button>
                    </form>
                </div>
            </aside>
            <div className="flex min-h-0 min-w-0 flex-col lg:h-screen">
                <div className="flex shrink-0 justify-end px-4 pt-3 lg:px-8 lg:pt-6">
                    <AdminLogoutButton />
                </div>
                <main className="flex-1 min-w-0 px-4 pb-8 lg:overflow-y-auto lg:px-8">{children}</main>
            </div>
        </div>
    )
}
