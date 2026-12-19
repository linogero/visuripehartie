import type Stripe from "stripe"
import { stopMonthlyDonation } from "@/app/actions/subscribe"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
    canStopMonthlyRenewal,
    isProfileOwnerId,
    isStripeSubscriptionId,
    MONTHLY_OWNER_KEY,
    monthlyPortalLoginUrl,
    ownsMonthlySubscription,
} from "@/lib/monthly-management"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import { formatCurrency } from "@/lib/utils"

async function getOwnedSubscriptions(userId: string, returnedId?: string) {
    if (!isStripeConfigured() || !isProfileOwnerId(userId)) return { subscriptions: [], unavailable: true }
    const stripe = getStripe()
    let unavailable = false
    const subscriptions = new Map<string, Stripe.Subscription>()

    // Retrieve the exact subscription after returning. Stripe Search is eventually consistent.
    if (returnedId && isStripeSubscriptionId(returnedId)) {
        try {
            const returned = await stripe.subscriptions.retrieve(returnedId)
            if (ownsMonthlySubscription(returned, userId)) subscriptions.set(returned.id, returned)
        } catch {
            unavailable = true
        }
    }

    try {
        const result = await stripe.subscriptions.search({
            query: `metadata['kind']:'monthly_support' AND metadata['${MONTHLY_OWNER_KEY}']:'${userId}'`,
            limit: 25,
        })
        for (const subscription of result.data) {
            if (!subscriptions.has(subscription.id) && ownsMonthlySubscription(subscription, userId) &&
                !["canceled", "incomplete", "incomplete_expired"].includes(subscription.status)) {
                subscriptions.set(subscription.id, subscription)
            }
        }
        unavailable ||= result.has_more
    } catch {
        unavailable = true
    }
    return { subscriptions: [...subscriptions.values()], unavailable }
}

export async function MonthlyDonationManagement({ userId, returnedId }: { userId: string; returnedId?: string }) {
    const { subscriptions, unavailable } = await getOwnedSubscriptions(userId, returnedId)
    const loginUrl = monthlyPortalLoginUrl()

    return (
        <Card id="donatie-lunara" className="scroll-mt-24">
            <CardContent className="p-6 space-y-4">
                <h2 className="text-xl font-bold text-neutral-900">Donația mea lunară</h2>
                <p className="text-sm text-neutral-600">Poți opri oricând următoarele plăți. Donațiile deja făcute nu se modifică.</p>
                {returnedId === "eroare" ? (
                    <p role="status" className="text-sm text-neutral-700">
                        Nu am putut deschide confirmarea din Stripe. Încearcă din nou sau folosește opțiunea de mai jos.
                    </p>
                ) : null}
                {unavailable ? (
                    <p role="status" className="text-sm text-neutral-700">
                        Nu am putut verifica toate donațiile lunare acum. Folosește opțiunea de mai jos dacă donația ta nu apare.
                    </p>
                ) : null}
                {subscriptions.map((subscription) => {
                    const amount = subscription.items.data[0]?.price.unit_amount
                    const stopped = subscription.status === "canceled" || subscription.cancel_at_period_end
                    return (
                        <div key={subscription.id} className="rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="font-semibold">{typeof amount === "number" ? `${formatCurrency(amount / 100)} pe lună` : "Donație lunară"}</p>
                                {stopped ? <p role="status" className="text-sm text-neutral-700">Donația nu se va mai reînnoi.</p> :
                                    subscription.cancel_at ? <p role="status" className="text-sm text-neutral-700">Oprirea donației este programată în Stripe.</p> : null}
                            </div>
                            {canStopMonthlyRenewal(subscription) ? (
                                <form action={stopMonthlyDonation}>
                                    <input type="hidden" name="subscriptionId" value={subscription.id} />
                                    <Button type="submit" variant="outline">Oprește donația lunară</Button>
                                </form>
                            ) : null}
                        </div>
                    )
                })}
                {loginUrl ? (
                    <div className="space-y-2">
                        <p className="text-sm text-neutral-600">
                            Pentru o donație mai veche sau făcută fără cont, intră în Stripe cu adresa de email folosită la plată.
                        </p>
                        <Button asChild variant="outline">
                            <a href={loginUrl}>Oprește o donație prin Stripe</a>
                        </Button>
                    </div>
                ) : null}
                <p className="text-sm text-neutral-600">
                    Nu găsești donația? Scrie-ne la{" "}
                    <a className="underline" href="mailto:contact@visuripehartie.ro">contact@visuripehartie.ro</a>.
                </p>
            </CardContent>
        </Card>
    )
}
