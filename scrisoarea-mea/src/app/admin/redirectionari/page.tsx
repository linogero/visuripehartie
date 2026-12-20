import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { redirect } from "next/navigation"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { canDeleteForm230, canRemoveForm230 } from "@/lib/form230-admin"

export default async function AdminRedirectionsPage({ searchParams }: { searchParams: Promise<{ archived?: string; deleted?: string; view?: string }> }) {
    const session = await getSession()
    if (session?.role !== "ADMIN") redirect("/login")

    const params = await searchParams
    const archived = params.view === "archived"
    const [individuals, companies] = await Promise.all([
        prisma.taxRedirectionRequest.findMany({
            where: { type: "INDIVIDUAL_230", status: archived ? "CANCELLED" : { not: "CANCELLED" } },
            select: { id: true, createdAt: true, firstName: true, lastName: true, email: true, status: true, year: true },
            orderBy: { createdAt: "desc" },
            take: 100,
        }),
        archived ? Promise.resolve([]) : prisma.companySponsorshipRequest.findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
        }),
    ])

    const rows = [
        ...individuals.map((r) => ({
            id: r.id,
            kind: "230" as const,
            createdAt: r.createdAt,
            label: `${r.lastName || ""} ${r.firstName || ""}`.trim() || r.email,
            email: r.email,
            status: r.status,
            detail: `An fiscal ${r.year} · #${r.id.slice(0, 8)}`,
            href: `/admin/redirectionari/${r.id}`,
            badge: "230 (Indiv.)",
        })),
        ...companies.map((r) => ({
            id: r.id,
            kind: "company" as const,
            createdAt: r.createdAt,
            label: r.companyName,
            email: r.email,
            status: r.status,
            detail: `${Number(r.sponsorshipAmount || r.requestedRedirectAmount || 0)} RON · ${r.flowType}`,
            href: `/admin/redirectionari/s/${r.id}`,
            badge: r.flowType === "FORM_177" ? "177 Draft" : "Sponsorizare",
        })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">{archived ? "Formulare arhivate" : "Redirecționări & Sponsorizări"}</h1>
                <Button asChild size="sm" variant="outline"><Link href={archived ? "/admin/redirectionari" : "/admin/redirectionari?view=archived"}>{archived ? "Înapoi la cereri" : "Vezi formulare arhivate"}</Link></Button>
            </div>
            {params.archived === "1" && <p role="status">Formularul a fost arhivat și exclus din exporturile noi.</p>}
            {params.deleted === "1" && <p role="status">Formularul și documentele sale au fost șterse din site.</p>}

            <div className="rounded-md border bg-white">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Data</TableHead>
                            <TableHead>Tip</TableHead>
                            <TableHead>Nume / Companie</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Detalii</TableHead>
                            <TableHead className="text-right">Acțiuni</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((req) => (
                            <TableRow key={`${req.kind}-${req.id}`}>
                                <TableCell>{req.createdAt.toLocaleDateString("ro-RO")}</TableCell>
                                <TableCell>
                                    <Badge variant={req.kind === "company" ? "default" : "secondary"}>
                                        {req.badge}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <div className="font-medium">{req.label}</div>
                                    <div className="text-xs text-slate-500">{req.email}</div>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline">{req.status === "SUBMITTED" && req.kind === "230" ? "Primit pe site" : req.status === "CANCELLED" && req.kind === "230" ? "Arhivat" : req.status}</Badge>
                                </TableCell>
                                <TableCell>{req.detail}</TableCell>
                                <TableCell className="text-right">
                                    <div className="flex flex-wrap justify-end gap-1">
                                        <Button asChild size="sm" variant="ghost">
                                            <Link href={req.href}>Vezi</Link>
                                        </Button>
                                        {req.kind === "230" && canRemoveForm230(req.status) && (
                                            <Button asChild size="sm" variant="outline">
                                                <Link href={`${req.href}?action=archive#arhivare`}>Arhivează</Link>
                                            </Button>
                                        )}
                                        {req.kind === "230" && canDeleteForm230(req.status) && (
                                            <Button asChild size="sm" variant="ghost" className="text-red-700 hover:text-red-800">
                                                <Link href={`${req.href}?action=delete#stergere`}>Șterge</Link>
                                            </Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {rows.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                                    {archived ? "Niciun formular arhivat." : "Nicio cerere înregistrată."}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}
