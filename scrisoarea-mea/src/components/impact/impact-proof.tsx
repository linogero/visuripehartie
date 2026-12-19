import { BadgeCheck, Play } from "lucide-react"
import { isVideoProof } from "@/lib/proof-media"

type Proof = { url: string; type: string }

export function ImpactProof({ proof, detailed = false }: { proof: Proof; detailed?: boolean }) {
    return (
        <figure className="relative overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
            {isVideoProof(proof.type, proof.url) ? (
                detailed ? (
                    <video src={proof.url} controls playsInline preload="none" className="block aspect-video max-h-[34rem] w-full bg-slate-900" aria-label="Dovadă video a livrării" />
                ) : (
                    <div className="grid aspect-video place-items-center bg-slate-900 text-white">
                        <span className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm"><Play size={16} aria-hidden="true" /> Dovadă video</span>
                    </div>
                )
            ) : (
                /* Approved proof images may have provider-specific public URLs. */
                // eslint-disable-next-line @next/next/no-img-element
                <img src={proof.url} alt="Fotografie aprobată care confirmă livrarea darului" loading="lazy"
                    className={detailed ? "block max-h-[34rem] w-full object-contain" : "block aspect-video w-full object-contain"} />
            )}
            <figcaption className="flex items-center gap-2 bg-white px-4 py-3 text-xs font-medium text-teal-800">
                <BadgeCheck size={16} aria-hidden="true" /> Dovadă verificată
            </figcaption>
        </figure>
    )
}
