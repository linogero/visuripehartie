import { getVerifiedImpactCount } from "@/lib/impact"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rate-limit"
import { headers } from "next/headers"
import { SITE_URL } from "@/lib/seo/site"
import { getLiveRaised } from "@/lib/live-donations"

export const dynamic = "force-dynamic"

export async function GET() {
    const headersList = await headers()
    const ip = headersList.get('x-forwarded-for') || 'unknown'

    // Loose rate limit for public APIs
    if (!checkRateLimit(ip + '_facts')) {
        return new NextResponse(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429 })
    }

    const raisedTotals = await getLiveRaised()
    const activeLetters = await prisma.scrisoare.count({
        where: { status: 'ACTIV', moderationStatus: 'approved', institution: { disabledAt: null } },
    })
    const fulfilledLetters = await getVerifiedImpactCount()

    const facts = {
        meta: {
            title: "Visuri pe hartie Public Stats",
            lastUpdated: new Date().toISOString(),
            license: "CC-BY-4.0",
            documentation: `${SITE_URL}/fapte`
        },
        data: {
            active_letters_count: activeLetters,
            fulfilled_wishes_count: fulfilledLetters,
            total_raised_ron: raisedTotals.total,
            currency: "RON"
        }
    }

    return NextResponse.json(facts, {
        headers: {
            'Cache-Control': 'no-store'
        }
    })
}
