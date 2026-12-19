import { HeartHandshake } from "lucide-react"
import { impactCredit, impactDate } from "@/lib/impact-display"

type Props = {
    publicName: string | null
    namedConsent: boolean
    community: boolean
    deliveredAt: Date | null
    proofAddedAt: Date
}

export function ImpactCredit({ publicName, namedConsent, community, deliveredAt, proofAddedAt }: Props) {
    const date = deliveredAt || proofAddedAt
    return (
        <div className="flex items-start gap-3 text-sm text-slate-600">
            <HeartHandshake size={18} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" />
            <div className="space-y-0.5">
                <p>{impactCredit(publicName, namedConsent, community)}</p>
                <p className="text-xs text-slate-500">
                    {deliveredAt ? "Livrată la " : "Dovadă încărcată la "}
                    <time dateTime={date.toISOString()}>{impactDate(date)}</time>
                </p>
            </div>
        </div>
    )
}
