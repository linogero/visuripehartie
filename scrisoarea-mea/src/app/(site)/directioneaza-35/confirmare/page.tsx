import Link from "next/link"
import { Button } from "@/components/ui/button"
import { CheckCircle2 } from "lucide-react"
import prisma from "@/lib/prisma"
import { cookies } from "next/headers"
import { FORM230_RECEIPT_COOKIE, verifyForm230Receipt } from "@/lib/form230-receipt"

export const dynamic = "force-dynamic"
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const }

export default async function ConfirmarePage() {
    const id = verifyForm230Receipt(
        (await cookies()).get(FORM230_RECEIPT_COOKIE)?.value, process.env.BETTER_AUTH_SECRET || ""
    )
    const request = id ? await prisma.taxRedirectionRequest.findFirst({
        where: { id, type: "INDIVIDUAL_230", status: { in: ["SUBMITTED", "READY_FOR_ANAF", "FILED"] } },
        select: { pdfUrl: true, year: true },
    }) : null
    if (!request?.pdfUrl) {
        return (
            <main className="mx-auto max-w-lg space-y-4 p-8 text-center">
                <h1 className="text-2xl font-bold">PDF-ul nu mai este disponibil aici</h1>
                <p>Dacă ai trimis deja formularul, nu îl retrimite. Contactează echipa pentru ajutor.</p>
                <Link href="/contact" className="underline">Contact</Link>
            </main>
        )
    }
    const { pdfUrl, year } = request

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
            <div className="w-full max-w-lg space-y-6 rounded-2xl bg-white p-8 text-center shadow-xl">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-600">
                    <CheckCircle2 className="h-10 w-10" />
                </div>

                <h1 className="text-3xl font-bold text-slate-900">
                    Mulțumim.
                    <br />
                    Formularul 230 a fost generat.
                </h1>

                <p className="text-lg leading-relaxed text-slate-600">
                    Formularul a fost primit pe platformă, nu a fost încă depus la ANAF. Poți descărca formularul 230
                    {year ? ` pentru anul ${year}` : ""}.
                </p>

                <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4 text-left text-sm text-slate-500">
                    <p>
                        <strong>Ce urmează?</strong>
                    </p>
                    <ul className="list-disc space-y-1 pl-5">
                        <li>Descarcă și păstrează PDF-ul generat.</li>
                        <li>Echipa verifică formularul înainte de orice transmitere către ANAF.</li>
                        <li>Poți primi confirmare pe email când procesul este finalizat (opțional).</li>
                    </ul>
                </div>

                <div className="flex flex-col gap-3 pt-4">
                    {pdfUrl && (
                        <Button
                            asChild
                            variant="outline"
                            className="w-full border-indigo-200 bg-indigo-50 py-6 text-lg text-indigo-700 hover:bg-indigo-100"
                        >
                            <a
                                href={pdfUrl}
                                download={`Formular_230_${year || "ANAF"}.pdf`}
                            >
                                Descarcă Formularul 230 (PDF)
                            </a>
                        </Button>
                    )}
                    <Button asChild className="w-full bg-indigo-600 py-6 text-lg text-white hover:bg-indigo-700">
                        <Link href="/">Înapoi la site</Link>
                    </Button>
                </div>
            </div>
        </main>
    )
}
