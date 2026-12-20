import { getVerifiedImpactCount } from "@/lib/impact"
import { prisma } from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
// import { FAQ_ITEMS } from "@/lib/constants"
import { CheckCircle2, Heart, Sparkles } from "lucide-react"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { MonthlySupportCard } from "@/components/monthly-support"
import { JsonLd } from "@/components/seo/json-ld"
import { FAQ_ITEMS } from "@/lib/constants"
import { generateFaqSchema, generateHowToSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"
import { pendingReservationInclude } from "@/lib/letters"

export const metadata = pageMetadata({
    title: "Donează pentru copii din România — scrisori verificate",
    description:
        "Visuri pe hârtie publică scrisori verificate ale copiilor. Donezi o dorință concretă, fără comision, cu dovadă foto sau video. Domeniu: visuripehartie.ro.",
    path: "/",
    keywords: ["donație copii", "scrisori Moș Crăciun", "ONG transparent", "formular 230"],
})

async function getStats() {
    const { LetterModeration } = await import("@/lib/letter-moderation")
    const activeLetters = await prisma.scrisoare.count({
        where: { moderationStatus: LetterModeration.APPROVED, status: 'ACTIV' }
    })
    const fulfilledLetters = await getVerifiedImpactCount()
    const donations = await prisma.donation.aggregate({ _sum: { amount: true }, where: { status: 'SUCCEEDED' } })
    return {
        active: activeLetters,
        fulfilled: fulfilledLetters,
        raised: Number(donations._sum.amount || 0)
    }
}

async function getFeaturedLetters() {
    const { publicWishlistWhere } = await import("@/lib/letter-moderation")
    return prisma.scrisoare.findMany({
        where: { ...publicWishlistWhere, status: 'ACTIV' },
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude() }
    })
}

const FAQ_ITEMS_REFINED = [
    { q: "Ajunge cadoul la copil?", a: "Absolut! Partenerii noștri (asociații verificate) încarcă o poză sau un video când înmânează cadoul tău. Vei primi notificarea pe email." },
    { q: "Sunt datele copiilor sigure?", a: "Da. Folosim doar prenumele și nu publicăm niciodată locația exactă. Siguranța lor este prioritatea noastră zero." },
    { q: "Pot cumpăra eu cadoul?", a: "Sigur! Poți rezerva o dorință și să trimiți pachetul personal. Noi îți dăm detaliile de livrare imediat după rezervare." },
    { q: "Ce este un 'Matching'?", a: "E magie! ✨ O companie sponsor alege să dubleze donațiile. Dacă tu donezi 50 lei, ei pun încă 50 lei." },
    { q: "Pot ajuta lunar?", a: "Da. Donația lunară este un abonament Stripe de 10, 25 sau 50 lei, separat de cadoul pentru o scrisoare. Îl poți opri oricând." },
    {
        q: "Ce fac dacă am o întrebare?",
        a: "Dacă ai orice întrebare, ne poți scrie folosind formularul de contact din pagina Despre. Îți vom răspunde cât de curând putem.",
        linkHref: "/despre#contact",
        linkText: "pagina Despre",
    },
]

export default async function HomePage() {
    const session = await getSession()
    const stats = await getStats()
    const letters = await getFeaturedLetters()

    return (
        <main className="bg-[var(--pastel-sage)]/30">
            <JsonLd data={[generateFaqSchema([...FAQ_ITEMS, ...FAQ_ITEMS_REFINED]), generateHowToSchema()]} />
            {/* Hero */}
            <section className="relative px-4 pb-12 pt-12 text-center sm:pb-20 sm:pt-24 border-b bg-[var(--pastel-cream)]">
                <div className="mx-auto max-w-4xl space-y-5 sm:space-y-8">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--pastel-lavender)] text-slate-700 text-sm font-medium sm:mb-4">
                        <Sparkles className="w-4 h-4" />
                        <span>Fă o faptă bună azi</span>
                    </div>
                    <h1 className="text-[clamp(2rem,8vw,3rem)] font-black leading-[1.08] tracking-tight text-slate-900 md:text-6xl">
                        Fii motivul <br />
                        <span className="text-blue-600">zâmbetului lor.</span>
                    </h1>
                    <p className="mx-auto max-w-2xl text-base leading-relaxed text-slate-600 sm:text-xl">
                        În spatele fiecărei scrisori este un copil cu o dorință simplă și o speranță mare. Alege o scrisoare și transformă un vis scris pe hârtie într-un moment adevărat de bucurie.
                    </p>

                    {/* Trust Microcopy */}
                    <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 py-1 text-xs font-medium text-slate-600 sm:gap-6 sm:py-2 sm:text-sm">
                        <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Copii verificați</div>
                        <div className="flex items-center gap-2"><Heart className="w-4 h-4 text-rose-500" /> 100% Impact</div>
                        <div className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-amber-500" /> Transparență totală</div>
                    </div>

                    <div className="mx-auto flex max-w-xs flex-col items-stretch justify-center gap-2 pt-2 sm:max-w-none sm:flex-row sm:items-center sm:gap-4 sm:pt-4">
                        <Button asChild size="lg" className="min-h-12 whitespace-normal rounded-full bg-blue-600 px-4 text-base text-white shadow-xl shadow-blue-200 transition-colors hover:bg-blue-700 sm:h-14 sm:px-8 sm:text-lg">
                            <Link href="/scrisori">Găsește o dorință 🎁</Link>
                        </Button>
                        <Button asChild size="lg" variant="ghost" className="min-h-12 whitespace-normal rounded-full px-4 text-base text-slate-700 hover:bg-slate-100 hover:text-slate-900 sm:h-14 sm:px-8 sm:text-lg">
                            <Link href="/cum-functioneaza">Cum funcționează?</Link>
                        </Button>
                    </div>
                </div>
            </section>

            {/* Metrics Strip */}
            <section className="py-6 sm:py-10 bg-[var(--pastel-blue)]/50 border-b border-slate-100 text-center shadow-sm z-10 relative">
                <div className="container mx-auto grid grid-cols-2 gap-x-3 gap-y-4 px-4 text-slate-900 sm:grid-cols-3 sm:gap-8">
                    <div>
                        <span className="block text-lg leading-tight sm:text-3xl font-black text-slate-800">{stats.active}</span>
                        <span className="mt-1 block text-[0.625rem] font-semibold uppercase leading-snug tracking-wide text-slate-600 sm:text-xs">Dorințe așteaptă</span>
                    </div>
                    <div>
                        <span className="block text-lg leading-tight sm:text-3xl font-black text-emerald-500">{stats.fulfilled}</span>
                        <span className="mt-1 block text-[0.625rem] font-semibold uppercase leading-snug tracking-wide text-slate-600 sm:text-xs">Visuri împlinite cu dovadă</span>
                    </div>
                    <div className="col-span-2 min-w-0 border-t border-slate-900/10 pt-4 sm:col-span-1 sm:border-0 sm:pt-0">
                        <span className="block text-lg leading-tight sm:text-3xl font-black text-blue-600">{formatCurrency(stats.raised).replace(/\s+/g, " ")}</span>
                        <span className="mt-1 block text-[0.625rem] font-semibold uppercase leading-snug tracking-wide text-slate-600 sm:text-xs">Donați cu Drag</span>
                    </div>
                </div>
            </section>

            {/* Featured Letters */}
            <section className="container mx-auto px-4 py-14 sm:py-24">
                <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-16">
                    <h2 className="text-3xl md:text-4xl font-bold mb-4 text-slate-900">Povești Noi</h2>
                    <p className="text-slate-500 text-lg">Câteva dintre scrisorile care au nevoie de ajutor chiar acum. Alege o poveste care rezonează cu tine.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {letters.map((l) => (
                        <div key={l.id} className="h-full">
                            <ScrisoareCard letter={l} />
                        </div>
                    ))}
                </div>

                <div className="text-center mt-16">
                    <Button asChild variant="outline" size="lg" className="rounded-full border-slate-300 text-slate-700 hover:border-slate-800 hover:bg-slate-50 px-8 h-12">
                        <Link href="/scrisori">Vezi toate dorințele &rarr;</Link>
                    </Button>
                </div>
            </section>

            {session?.role !== 'PARTNER' && (
                <section className="py-24 relative overflow-hidden">
                    {/* Background Blobs for depth */}
                    <div className="absolute top-0 left-0 w-full h-full opacity-30 pointer-events-none">
                        <div className="absolute top-20 -left-20 w-96 h-96 bg-[var(--pastel-blue)] rounded-full blur-3xl mix-blend-multiply"></div>
                        <div className="absolute bottom-20 right-20 w-80 h-80 bg-[var(--pastel-pink)] rounded-full blur-3xl mix-blend-multiply"></div>
                    </div>

                    <div className="container mx-auto px-4 max-w-4xl relative z-10">
                        <MonthlySupportCard initialAmount={25} />
                    </div>
                </section>
            )}

            {/* Transparency — secondary to main wishlist CTA */}
            <section className="py-14 border-y border-slate-100 bg-white">
                <div className="container mx-auto px-4 max-w-3xl">
                    <div className="rounded-2xl border border-teal-100 bg-teal-50/60 px-5 py-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                                Fondul pentru alte dorințe
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                                Banii redirecționați din dorințe îndeplinite extern rămân vizibili și sunt
                                folosiți pentru alte nevoi verificate.
                            </p>
                        </div>
                        <Button
                            asChild
                            variant="outline"
                            className="shrink-0 rounded-full border-teal-300 text-teal-800 hover:bg-teal-100 hover:text-teal-900"
                        >
                            <Link href="/fond">Vezi fondul</Link>
                        </Button>
                    </div>
                </div>
            </section>

            {/* Trust/FAQ */}
            <section className="py-24 bg-[var(--pastel-cream)]">
                <div className="container mx-auto px-4 max-w-3xl">
                    <div className="text-center mb-14">
                        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">Totul e simplu și curat</h2>
                        <p className="text-slate-500 text-lg">Răspundem la ce contează.</p>
                    </div>

                    <div className="grid gap-5">
                        {FAQ_ITEMS_REFINED.map((item, idx) => {
                            const linkHref = "linkHref" in item ? item.linkHref : undefined
                            const linkText = "linkText" in item ? item.linkText : undefined
                            const parts =
                                linkHref && linkText && item.a.includes(linkText)
                                    ? item.a.split(linkText)
                                    : null

                            return (
                            <div key={idx} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-100 shadow-sm shadow-slate-200/50 hover:border-slate-200 hover:shadow-md transition-all text-left">
                                <div className="flex gap-4 sm:gap-5">
                                    <span className="flex-shrink-0 w-8 h-8 rounded-full bg-[var(--pastel-blue)] text-blue-600 font-bold text-sm flex items-center justify-center" aria-hidden>?</span>
                                    <div className="min-w-0">
                                        <h3 className="font-bold text-slate-900 text-base sm:text-lg mb-2 leading-snug">{item.q}</h3>
                                        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                                            {parts ? (
                                                <>
                                                    {parts[0]}
                                                    <Link
                                                        href={linkHref!}
                                                        className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
                                                    >
                                                        {linkText}
                                                    </Link>
                                                    {parts[1]}
                                                </>
                                            ) : (
                                                item.a
                                            )}
                                        </p>
                                    </div>
                                </div>
                            </div>
                            )
                        })}
                    </div>
                </div>
            </section>
        </main>
    )
}
