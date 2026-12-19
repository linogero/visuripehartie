import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { ImpactCredit } from "@/components/impact/impact-credit"
import { ImpactProof } from "@/components/impact/impact-proof"
import { getImpactEntries } from "@/lib/impact"
import { impactWish } from "@/lib/impact-display"
import { categoryLabel } from "@/lib/seo/categories"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    return {
        title: "Dovadă de livrare",
        description: "Dorință îndeplinită, cu dovadă de livrare verificată de Visuri pe hârtie.",
        alternates: { canonical: `/impact/${id}` },
    }
}

export default async function ImpactDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const [entry] = await getImpactEntries(id)
    if (!entry) notFound()

    const category = categoryLabel(entry.category)

    return (
        <main className="min-h-screen bg-gradient-to-b from-teal-50 to-slate-50 px-6 py-10 sm:py-16">
            <article className="mx-auto max-w-4xl">
                <Link href="/impact" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-teal-900 underline-offset-4 hover:underline">
                    <ArrowLeft size={16} aria-hidden="true" /> Înapoi la dorințe îndeplinite
                </Link>
                <header className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
                    <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{category}</p>
                    <h1 className="break-words text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                        {impactWish(entry.items, entry.wishList, category)}
                    </h1>
                    <ImpactCredit {...entry} />
                </header>
                <section aria-label="Dovezi de livrare" className="mt-6 grid gap-5">
                    {entry.proofs.map(proof => <ImpactProof key={proof.id} proof={proof} detailed />)}
                </section>
            </article>
        </main>
    )
}
