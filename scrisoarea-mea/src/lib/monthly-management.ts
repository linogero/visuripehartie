import type Stripe from "stripe"

export const MONTHLY_OWNER_KEY = "visuri_donor_user_id"

export function isProfileOwnerId(value: string) {
    return /^[A-Za-z0-9_-]{1,128}$/.test(value)
}

export function isStripeSubscriptionId(value: string) {
    return /^sub_[A-Za-z0-9]{1,128}$/.test(value)
}

export function ownsMonthlySubscription(subscription: Stripe.Subscription, userId: string) {
    return isProfileOwnerId(userId) &&
        subscription.metadata?.kind === "monthly_support" &&
        subscription.metadata[MONTHLY_OWNER_KEY] === userId
}

export function canStopMonthlyRenewal(subscription: Stripe.Subscription) {
    return !subscription.cancel_at_period_end &&
        !subscription.cancel_at &&
        ["active", "trialing", "past_due", "unpaid", "paused"].includes(subscription.status)
}

export const MONTHLY_STOP_NOTICE_KEY = "visuri_stop_notice_period"

export function sameBillingEmail(left: string | null | undefined, right: string | null | undefined) {
    const a = left?.trim().toLowerCase()
    const b = right?.trim().toLowerCase()
    return Boolean(a && b && a.includes("@") && a === b)
}

export function subscriptionCustomerId(subscription: Stripe.Subscription) {
    return typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id
}

export function ownsLegacyMonthlySubscription(
    subscription: Stripe.Subscription,
    profileEmail: string,
    record: { stripeSubscriptionId: string | null; stripeCustomerId: string | null; donorEmail: string },
    customerEmail: string | null,
) {
    return subscription.metadata?.kind === "monthly_support" &&
        !subscription.metadata[MONTHLY_OWNER_KEY] &&
        record.stripeSubscriptionId === subscription.id &&
        Boolean(record.stripeCustomerId && record.stripeCustomerId === subscriptionCustomerId(subscription)) &&
        sameBillingEmail(record.donorEmail, profileEmail) &&
        sameBillingEmail(customerEmail, profileEmail)
}

export function monthlyPeriodEnd(subscription: Stripe.Subscription) {
    const ends = subscription.items.data.map(item => item.current_period_end)
    const end = Math.max(...ends)
    return Number.isSafeInteger(end) && end > 0 ? end : null
}

export function monthlyStopNoticePeriod(subscription: Stripe.Subscription) {
    const value = subscription.metadata?.[MONTHLY_STOP_NOTICE_KEY]
    return (subscription.cancel_at_period_end || subscription.status === "canceled") &&
        typeof value === "string" && /^\d{1,12}$/.test(value) && Number(value) > 0 ? Number(value) : null
}

export function monthlyNoticeId(subscriptionId: string, period: number) {
    return `monthly-stop-${subscriptionId}-${period}`
}

export function monthlyEndLabel(value: number) {
    return new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "long", timeZone: "Europe/Bucharest",
    }).format(new Date(value * 1000))
}

export function monthlyPortalLoginUrl(value = process.env.STRIPE_MONTHLY_PORTAL_LOGIN_URL) {
    if (!value) return null
    try {
        const url = new URL(value.trim())
        if (url.origin !== "https://billing.stripe.com" ||
            url.username || url.password || url.search || url.hash ||
            !/^\/p\/login\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) return null
        return url.href
    } catch {
        return null
    }
}
