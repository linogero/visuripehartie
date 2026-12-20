import type Stripe from "stripe"
import {
    canStopMonthlyRenewal, MONTHLY_STOP_NOTICE_KEY, monthlyPeriodEnd, monthlyStopNoticePeriod,
} from "./monthly-management"

export type MonthlyStopResult = "oprita" | "email-nereusit" | "deja-oprita" | "eroare"

type MonthlyStopDeps = {
    retrieveOwned(id: string): Promise<Stripe.Subscription | null>
    schedule(id: string, params: Stripe.SubscriptionUpdateParams): Promise<Stripe.Subscription>
    notify(subscription: Stripe.Subscription, period: number): Promise<void>
    onNotificationFailure?(): void
}

export async function runMonthlyStop(id: string, retryEmail: boolean, deps: MonthlyStopDeps): Promise<MonthlyStopResult> {
    let subscription = await deps.retrieveOwned(id)
    if (!subscription) return "eroare"

    if (retryEmail) {
        if (!monthlyStopNoticePeriod(subscription)) return "eroare"
    } else {
        if (!canStopMonthlyRenewal(subscription)) return "deja-oprita"
        const period = monthlyPeriodEnd(subscription)
        if (!period) return "eroare"
        try {
            subscription = await deps.schedule(subscription.id, {
                cancel_at_period_end: true,
                metadata: { [MONTHLY_STOP_NOTICE_KEY]: String(period) },
            })
        } catch {
            // A network timeout can occur after Stripe accepted the change; confirm its authoritative state.
            subscription = await deps.retrieveOwned(id)
            if (!subscription) return "eroare"
        }
        if (!subscription.cancel_at_period_end && subscription.status !== "canceled") return "eroare"
    }

    const period = monthlyStopNoticePeriod(subscription)
    if (!period) return "deja-oprita"
    try {
        await deps.notify(subscription, period)
        return "oprita"
    } catch {
        // The schedule is authoritative even when notification delivery fails.
        deps.onNotificationFailure?.()
        return "email-nereusit"
    }
}
