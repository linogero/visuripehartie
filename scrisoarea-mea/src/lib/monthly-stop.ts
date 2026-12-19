import "server-only"
import type Stripe from "stripe"
import prisma from "@/lib/prisma"
import { sendMonthlyCancellationEmail } from "@/lib/email"
import { monthlyEndLabel, monthlyNoticeId } from "@/lib/monthly-management"
import { runMonthlyStop } from "@/lib/monthly-stop-flow"
import { getOwnedMonthlySubscription, MONTHLY_STOP_EMAIL_ACCEPTED, type MonthlyProfile } from "@/lib/monthly-profile"
import { getStripe } from "@/lib/stripe"

async function notifyStop(profile: MonthlyProfile, subscription: Stripe.Subscription, period: number) {
    const id = monthlyNoticeId(subscription.id, period)
    const previous = await prisma.actionLog.findUnique({ where: { id }, select: { actionType: true } })
    if (previous?.actionType === MONTHLY_STOP_EMAIL_ACCEPTED) return

    const accepted = await sendMonthlyCancellationEmail({
        to: profile.email,
        endDate: monthlyEndLabel(period),
        idempotencyKey: id,
    })
    if (!accepted?.id) throw new Error("Missing email acceptance")

    await prisma.actionLog.upsert({
        where: { id },
        create: {
            id,
            actorType: "SYSTEM",
            actorId: "monthly-support",
            actionType: MONTHLY_STOP_EMAIL_ACCEPTED,
            targetType: "MONTHLY_SUBSCRIPTION",
            targetId: subscription.id,
            metadata: JSON.stringify({ providerMessageId: accepted.id }),
        },
        update: {},
    })
}

export async function stopOwnedMonthlyDonation(profile: MonthlyProfile, id: string, retryEmail: boolean) {
    return runMonthlyStop(id, retryEmail, {
        retrieveOwned: (id) => getOwnedMonthlySubscription(profile, id),
        schedule: (id, params) => getStripe().subscriptions.update(id, params),
        notify: (subscription, period) => notifyStop(profile, subscription, period),
        onNotificationFailure: () => console.error("[monthly-stop] cancellation notification not confirmed"),
    })
}
