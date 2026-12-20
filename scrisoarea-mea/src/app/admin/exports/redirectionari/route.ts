import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { NextResponse } from "next/server"

export async function GET() {
    const session = await getSession()
    if (session?.role !== 'ADMIN') {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    const requests = await prisma.taxRedirectionRequest.findMany({
        where: { status: { not: 'CANCELLED' } },
        orderBy: { createdAt: 'desc' }
    })

    const csvHeader = "ID,Data,Tip,Status,Nume/Firma,Email,Telefon,CNP/CUI,Suma,Oras,Judet\n"
    const csvText = (value: string | null | undefined) => {
        const text = value ?? ""
        const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
        return `"${safe.replace(/"/g, '""')}"`
    }
    const csvRows = requests.map(req => {
        const name = req.type === 'COMPANY_177' ? req.companyName : `${req.lastName ?? ""} ${req.firstName ?? ""}`
        const identifier = req.type === 'COMPANY_177' ? req.cui : req.cnp
        return [
            csvText(req.id),
            csvText(req.createdAt.toISOString()),
            csvText(req.type),
            csvText(req.status),
            csvText(name),
            csvText(req.email),
            csvText(req.phone),
            csvText(identifier),
            req.amountRON || 0,
            csvText(req.city),
            csvText(req.county),
        ].join(',')
    }).join('\n')

    const csv = csvHeader + csvRows

    return new NextResponse(csv, {
        headers: {
            'Content-Type': 'text/csv',
            'Cache-Control': 'private, no-store',
            'Content-Disposition': `attachment; filename="redirectionari_${new Date().toISOString().slice(0, 10)}.csv"`
        }
    })
}
