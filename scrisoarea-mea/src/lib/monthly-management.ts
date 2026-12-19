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

export function monthlyStopPortalParams(subscription: Stripe.Subscription, userId: string, returnUrl: string): Stripe.BillingPortal.SessionCreateParams | null {
    if (!ownsMonthlySubscription(subscription, userId) || !canStopMonthlyRenewal(subscription)) return null

    const customer = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id
    if (!customer) return null
    return {
        customer,
        locale: "ro",
        return_url: returnUrl,
        flow_data: {
            type: "subscription_cancel",
            subscription_cancel: { subscription: subscription.id },
            after_completion: { type: "redirect", redirect: { return_url: returnUrl } },
        },
    }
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
