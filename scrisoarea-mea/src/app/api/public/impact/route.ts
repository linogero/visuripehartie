import { NextResponse } from "next/server"
import { getImpactEntries } from "@/lib/impact"
import { impactCredit, impactWish } from "@/lib/impact-display"

export const revalidate = 600

export async function GET() {
    const entries = await getImpactEntries()
    const data = entries.slice(0, 20).map(entry => ({
        wish: impactWish(entry.items, entry.wishList, entry.category),
        category: entry.category,
        attribution: impactCredit(entry.publicName, entry.namedConsent, entry.community),
        delivered_at: entry.deliveredAt?.toISOString() ?? null,
        proof_added_at: entry.proofAddedAt.toISOString(),
        proof_type: entry.proofs[0].type,
        proof_url: entry.proofs[0].url,
    }))

    return NextResponse.json({ data }, {
        headers: {
            'Cache-Control': 'public, s-maxage=600'
        }
    })
}
