import "server-only"
import type Stripe from "stripe"
import prisma from "@/lib/prisma"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import {
    MONTHLY_OWNER_KEY, isProfileOwnerId, isStripeSubscriptionId, monthlyNoticeId,
    monthlyStopNoticePeriod, ownsLegacyMonthlySubscription, ownsMonthlySubscription,
    sameBillingEmail, subscriptionCustomerId,
} from "@/lib/monthly-management"

export type MonthlyProfile = { id: string; email: string; emailVerified: boolean }

export const MONTHLY_STOP_EMAIL_ACCEPTED = "MONTHLY_STOP_EMAIL_ACCEPTED"

function eligibleProfile(profile: MonthlyProfile) {
    return profile.emailVerified && isProfileOwnerId(profile.id) && sameBillingEmail(profile.email, profile.email)
}

async function canManageSubscription(stripe: Stripe, subscription: Stripe.Subscription, profile: MonthlyProfile) {
    if (!eligibleProfile(profile)) return false
    if (ownsMonthlySubscription(subscription, profile.id)) return true
    if (subscription.metadata?.kind !== "monthly_support" || subscription.metadata[MONTHLY_OWNER_KEY]) return false

    const record = await prisma.monthlySubscription.findUnique({
        where: { stripeSubscriptionId: subscription.id },
        select: { stripeSubscriptionId: true, stripeCustomerId: true, donorEmail: true },
    })
    const customerId = subscriptionCustomerId(subscription)
    if (!record || !customerId || record.stripeCustomerId !== customerId ||
        !sameBillingEmail(record.donorEmail, profile.email)) return false
    const customer = await stripe.customers.retrieve(customerId)
    return !customer.deleted && ownsLegacyMonthlySubscription(subscription, profile.email, record, customer.email)
}

export async function getOwnedMonthlySubscription(profile: MonthlyProfile, id: string) {
    if (!eligibleProfile(profile) || !isStripeSubscriptionId(id) || !isStripeConfigured()) return null
    const stripe = getStripe()
    const subscription = await stripe.subscriptions.retrieve(id)
    return await canManageSubscription(stripe, subscription, profile) ? subscription : null
}

export async function listOwnedMonthlySubscriptions(profile: MonthlyProfile) {
    if (!eligibleProfile(profile) || !isStripeConfigured()) return { subscriptions: [], unavailable: true }

    const stripe = getStripe()
    const ids = new Set<string>()
    let unavailable = false
    const [linked, legacy] = await Promise.allSettled([
        stripe.subscriptions.search({
            query: `metadata['kind']:'monthly_support' AND metadata['${MONTHLY_OWNER_KEY}']:'${profile.id}'`,
            limit: 25,
        }),
        prisma.$queryRaw<{ stripeSubscriptionId: string }[]>`
            SELECT "stripeSubscriptionId" FROM "MonthlySubscription"
            WHERE "stripeSubscriptionId" IS NOT NULL AND "status" <> 'INCOMPLETE'
              AND lower(trim("donorEmail")) = ${profile.email.trim().toLowerCase()}
            ORDER BY "createdAt" DESC LIMIT 25
        `,
    ])
    if (linked.status === "fulfilled") {
        for (const sub of linked.value.data) {
            if (ownsMonthlySubscription(sub, profile.id) && isStripeSubscriptionId(sub.id) &&
                !["canceled", "incomplete", "incomplete_expired"].includes(sub.status)) ids.add(sub.id)
        }
        unavailable ||= linked.value.has_more
    } else unavailable = true
    if (legacy.status === "fulfilled") {
        for (const sub of legacy.value) if (isStripeSubscriptionId(sub.stripeSubscriptionId)) ids.add(sub.stripeSubscriptionId)
        unavailable ||= legacy.value.length === 25
    } else unavailable = true

    const checked = await Promise.allSettled([...ids].map(id => getOwnedMonthlySubscription(profile, id)))
    const subscriptions: Stripe.Subscription[] = []
    for (const result of checked) {
        if (result.status === "rejected") unavailable = true
        else if (result.value &&
            !["incomplete", "incomplete_expired"].includes(result.value.status) &&
            (result.value.status !== "canceled" || monthlyStopNoticePeriod(result.value))) {
            subscriptions.push(result.value)
        }
    }
    return { subscriptions, unavailable }
}

export async function acceptedMonthlyNoticeIds(subscriptions: Stripe.Subscription[]) {
    const ids = subscriptions.flatMap(sub => {
        const period = monthlyStopNoticePeriod(sub)
        return period ? [monthlyNoticeId(sub.id, period)] : []
    })
    if (!ids.length) return new Set<string>()
    const found = await prisma.actionLog.findMany({
        where: { id: { in: ids }, actionType: MONTHLY_STOP_EMAIL_ACCEPTED },
        select: { id: true },
    })
    return new Set(found.map(row => row.id))
}
