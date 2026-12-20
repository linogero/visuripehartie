import prisma from "@/lib/prisma"

export const liveSucceededDonationWhere = {
    status: "SUCCEEDED" as const,
    stripeSessionId: { startsWith: "cs_live_" },
}

const liveMonthlyWhere = {
    stripeSessionId: { startsWith: "cs_live_" },
    status: { in: ["ACTIVE", "PAST_DUE", "CANCELED"] },
}

function addUtcMonths(date: Date, months: number) {
    const next = new Date(date.getTime())
    const day = next.getUTCDate()
    next.setUTCMonth(next.getUTCMonth() + months)
    if (next.getUTCDate() < day) next.setUTCDate(0)
    return next
}

export function paidMonthlyCycles(start: Date, until: Date) {
    let count = 0
    while (count < 240 && addUtcMonths(start, count).getTime() <= until.getTime()) count += 1
    return count
}

export function monthlyPaymentDates(start: Date, until: Date) {
    return Array.from({ length: paidMonthlyCycles(start, until) }, (_, index) => addUtcMonths(start, index))
}

export async function getLiveRaised() {
    const [donations, subscriptions] = await Promise.all([
        prisma.donation.aggregate({
            where: liveSucceededDonationWhere,
            _sum: { amount: true, matchedAmount: true },
            _count: true,
        }),
        prisma.monthlySubscription.findMany({
            where: liveMonthlyWhere,
            select: { amount: true, status: true, createdAt: true, updatedAt: true },
        }),
    ])

    const now = new Date()
    let monthly = 0
    let monthlyCount = 0
    for (const subscription of subscriptions) {
        const until = subscription.status === "CANCELED" ? subscription.updatedAt : now
        const cycles = paidMonthlyCycles(subscription.createdAt, until)
        monthly += cycles * Number(subscription.amount)
        monthlyCount += cycles
    }

    const letters = Number(donations._sum.amount || 0)
    const matched = Number(donations._sum.matchedAmount || 0)
    return {
        total: letters + matched + monthly,
        count: donations._count + monthlyCount,
    }
}

export type PublicTransaction = {
    id: string
    donor: string
    paidAt: Date
    amount: number
    currency: string
    destination:
        | { kind: "letter"; name: string; code: string | null; href: string }
        | { kind: "monthly" }
        | { kind: "archived" }
}

export async function listPublicTransactions(limit = 100): Promise<PublicTransaction[]> {
    const [donations, subscriptions] = await Promise.all([
        prisma.$queryRaw<Array<{
            id: string
            donor: string
            paidAt: Date | string
            amount: number | string | bigint
            currency: string
            letterName: string | null
            letterCode: string | null
            letterHref: string | null
        }>>`
            SELECT
                d.id AS id,
                CASE
                    WHEN d.isAnonymous = 1 OR d.donorName IS NULL OR trim(d.donorName) = '' THEN 'Anonim'
                    WHEN instr(trim(d.donorName), ' ') = 0 THEN trim(d.donorName)
                    ELSE substr(trim(d.donorName), 1, instr(trim(d.donorName), ' ') - 1) || ' ' ||
                         upper(substr(trim(d.donorName), length(trim(d.donorName)) - instr(reverse(trim(d.donorName)), ' ') + 2, 1)) || '.'
                END AS donor,
                COALESCE(d.paidAt, d.createdAt) AS paidAt,
                d.amount AS amount,
                d.currency AS currency,
                s.childFirstName AS letterName,
                s.publicCode AS letterCode,
                COALESCE(s.slug, s.publicCode, s.id) AS letterHref
            FROM Donation d
            LEFT JOIN Scrisoare s ON s.id = d.scrisoareId
            WHERE d.status = 'SUCCEEDED'
              AND d.stripeSessionId LIKE 'cs_live_%'
              AND d.rowid IN (
                    SELECT MIN(d2.rowid)
                    FROM Donation d2
                    WHERE d2.status = 'SUCCEEDED' AND d2.stripeSessionId LIKE 'cs_live_%'
                    GROUP BY COALESCE(d2.stripePaymentIntentId, d2.id)
              )
            ORDER BY paidAt DESC
            LIMIT ${limit}
        `,
        prisma.$queryRaw<Array<{
            id: string
            donor: string
            amount: number | string | bigint
            currency: string
            status: string
            createdAt: Date | string
            updatedAt: Date | string
        }>>`
            SELECT
                s.id AS id,
                CASE
                    WHEN joined.name IS NULL OR trim(joined.name) = '' THEN 'Anonim'
                    WHEN instr(trim(joined.name), ' ') = 0 THEN trim(joined.name)
                    ELSE substr(trim(joined.name), 1, instr(trim(joined.name), ' ') - 1) || ' ' ||
                         upper(substr(trim(joined.name), length(trim(joined.name)) - instr(reverse(trim(joined.name)), ' ') + 2, 1)) || '.'
                END AS donor,
                s.amount AS amount,
                s.currency AS currency,
                s.status AS status,
                s.createdAt AS createdAt,
                s.updatedAt AS updatedAt
            FROM MonthlySubscription s
            LEFT JOIN (
                SELECT
                    email,
                    TRIM(COALESCE(NULLIF(TRIM(COALESCE(firstName, '') || ' ' || COALESCE(lastName, '')), ''), name, '')) AS name
                FROM user
            ) joined ON LOWER(joined.email) = LOWER(s.donorEmail)
            WHERE s.stripeSessionId LIKE 'cs_live_%'
              AND s.status IN ('ACTIVE', 'PAST_DUE', 'CANCELED')
        `,
    ])

    const letterRows: PublicTransaction[] = donations.map((donation) => ({
        id: donation.id,
        donor: donation.donor,
        paidAt: new Date(donation.paidAt),
        amount: Number(donation.amount),
        currency: donation.currency || "RON",
        destination: donation.letterName
            ? {
                kind: "letter",
                name: donation.letterName,
                code: donation.letterCode,
                href: `/scrisori/${donation.letterHref}`,
            }
            : { kind: "archived" },
    }))

    const now = new Date()
    const monthlyRows: PublicTransaction[] = subscriptions.flatMap((subscription) => {
        const updatedAt = new Date(subscription.updatedAt)
        const until = subscription.status === "CANCELED" ? updatedAt : now
        return monthlyPaymentDates(new Date(subscription.createdAt), until).map((date, index) => ({
            id: `${subscription.id}-${index}`,
            donor: subscription.donor,
            paidAt: date,
            amount: Number(subscription.amount),
            currency: subscription.currency || "RON",
            destination: { kind: "monthly" as const },
        }))
    })

    return [...letterRows, ...monthlyRows]
        .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())
        .slice(0, limit)
}
