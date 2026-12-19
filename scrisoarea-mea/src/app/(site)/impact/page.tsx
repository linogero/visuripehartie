import Link from "next/link"
import { ArrowUpRight, BadgeCheck, HeartHandshake } from "lucide-react"
import { ImpactCredit } from "@/components/impact/impact-credit"
import { ImpactProof } from "@/components/impact/impact-proof"
import { getImpactEntries } from "@/lib/impact"
import { impactWish } from "@/lib/impact-display"
import { isVideoProof } from "@/lib/proof-media"
import { categoryLabel } from "@/lib/seo/categories"
import { pageMetadata } from "@/lib/seo/metadata"

export const dynamic = "force-dynamic"

export const metadata = pageMetadata({
    title: "Dorințe îndeplinite | Visuri pe hârtie",
    description: "Vezi ce dorințe au devenit realitate și dovezile de livrare verificate de echipa Visuri pe hârtie.",
    path: "/impact",
})

export default async function ImpactPage() {
    const entries = await getImpactEntries()

    return (
        <main className="min-h-screen bg-slate-50 pb-20">
            <section className="border-b border-teal-100 bg-gradient-to-br from-teal-50 via-white to-sky-50 px-6 py-16 sm:py-24">
                <div className="mx-auto max-w-6xl">
                    <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-teal-800">
                        <BadgeCheck aria-hidden="true" size={18} /> Impact verificat
                    </p>
                    <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-6xl">Dorințe îndeplinite</h1>
                    <p className="mt-5 max-w-xl text-pretty leading-7 text-slate-600">
                        De la scrisoarea de mână la darul primit. Aici vezi dorințele îndeplinite pentru care am aprobat o fotografie sau un video de la livrare.
                    </p>
                </div>
            </section>

            <section aria-label="Galeria dorințelor îndeplinite" className="mx-auto max-w-7xl px-6 py-10 sm:px-8 sm:py-14">
                {entries.length === 0 ? (
                    <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
                        <HeartHandshake aria-hidden="true" className="mx-auto mb-4 text-teal-700" size={28} />
                        <h2 className="text-xl font-semibold text-slate-900">Momentan nu sunt dovezi publicate</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">Când aprobăm o dovadă de livrare, dorința îndeplinită apare aici.</p>
                        <Link className="mt-5 inline-block font-semibold text-teal-800 underline-offset-4 hover:underline" href="/cum-functioneaza">Vezi cum funcționează</Link>
                    </div>
                ) : (
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {entries.map(entry => {
                            const category = categoryLabel(entry.category)
                            const wish = impactWish(entry.items, entry.wishList, category)
                            const cover = entry.proofs.find(proof => !isVideoProof(proof.type, proof.url)) || entry.proofs[0]
                            return (
                                <article key={entry.id} className="flex min-w-0 flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                                    <div className="space-y-2 break-words">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{category}</p>
                                        <h2 className="text-2xl font-semibold leading-tight tracking-tight text-slate-950">{wish}</h2>
                                    </div>
                                    <ImpactCredit {...entry} />
                                    <div className="mt-auto">
                                        <ImpactProof proof={cover} />
                                        <Link href={`/impact/${entry.id}`} aria-label={`Vezi dovada: ${wish}`}
                                            className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-teal-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700">
                                            Vezi dovada <ArrowUpRight size={16} aria-hidden="true" />
                                        </Link>
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                )}
            </section>
        </main>
    )
}
