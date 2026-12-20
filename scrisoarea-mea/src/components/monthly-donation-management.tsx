import { retryMonthlyCancellationEmail, stopMonthlyDonation } from "@/app/actions/subscribe"
import { Card, CardContent } from "@/components/ui/card"
import {
    canStopMonthlyRenewal, monthlyEndLabel, monthlyNoticeId, monthlyPeriodEnd, monthlyStopNoticePeriod,
} from "@/lib/monthly-management"
import { acceptedMonthlyNoticeIds, listOwnedMonthlySubscriptions, type MonthlyProfile } from "@/lib/monthly-profile"
import { formatCurrency } from "@/lib/utils"
import { MonthlyStopSubmit } from "@/components/monthly-stop-submit"

const messages: Record<string, string> = {
    oprita: "Reînnoirea donației este oprită. Am trimis confirmarea pe email.",
    "email-nereusit": "Reînnoirea donației este oprită. Nu am putut confirma trimiterea emailului. Poți reîncerca mai jos.",
    "deja-oprita": "Donația nu se va mai reînnoi.",
    eroare: "Nu am putut confirma oprirea donației. Verifică starea de mai jos și încearcă din nou.",
}

export async function MonthlyDonationManagement({ profile, result }: { profile: MonthlyProfile; result?: string }) {
    const { subscriptions, unavailable } = await listOwnedMonthlySubscriptions(profile)
    const accepted = await acceptedMonthlyNoticeIds(subscriptions).catch(() => new Set<string>())
    const pendingNotice = subscriptions.some(sub => {
        const period = monthlyStopNoticePeriod(sub)
        return period && !accepted.has(monthlyNoticeId(sub.id, period))
    })
    const knownStop = subscriptions.some(sub => sub.cancel_at_period_end || sub.cancel_at || sub.status === "canceled")
    const message = result === "eroare" || (result === "deja-oprita" && knownStop) ||
        (result === "email-nereusit" && pendingNotice) || (result === "oprita" && accepted.size > 0) ? messages[result] : null

    return (
        <Card id="donatie-lunara" className="scroll-mt-24">
            <CardContent className="p-6 space-y-4">
                <h2 className="text-xl font-bold text-neutral-900">Donația mea lunară</h2>
                <p className="text-sm text-neutral-600">Poți opri următoarele plăți direct din cont. Donațiile deja făcute nu se modifică.</p>
                {message && <p role="status" className="text-sm text-neutral-700">{message}</p>}
                {unavailable && <p role="status" className="text-sm text-neutral-700">Nu am putut verifica toate donațiile lunare acum.</p>}
                {!subscriptions.length && !unavailable && <p className="text-sm text-neutral-600">Nu am găsit o donație lunară activă pentru acest cont.</p>}
                {subscriptions.map((subscription) => {
                    const amount = subscription.items.data[0]?.price.unit_amount
                    const end = subscription.cancel_at ?? monthlyPeriodEnd(subscription)
                    const stopped = subscription.status === "canceled" || subscription.cancel_at_period_end || Boolean(subscription.cancel_at)
                    const notice = monthlyStopNoticePeriod(subscription)
                    return (
                        <div key={subscription.id} className="rounded-lg border p-4 space-y-3">
                            <p className="font-semibold">{typeof amount === "number" ? `${formatCurrency(amount / 100)} pe lună` : "Donație lunară"}</p>
                            {stopped && <p className="text-sm text-neutral-700">
                                Donația nu se va mai reînnoi.{end && subscription.status !== "canceled" ? ` Perioada curentă se încheie la ${monthlyEndLabel(end)}.` : ""}
                            </p>}
                            {canStopMonthlyRenewal(subscription) && (
                                <details>
                                    <summary className="w-fit cursor-pointer rounded-md border px-3 py-2 text-sm font-medium hover:bg-neutral-50">Oprește donația lunară</summary>
                                    <form action={stopMonthlyDonation} className="mt-3 space-y-3">
                                        <input type="hidden" name="subscriptionId" value={subscription.id} />
                                        <input type="hidden" name="confirm" value="yes" />
                                        <p className="text-sm text-neutral-700">
                                            {end ? `Perioada curentă se încheie la ${monthlyEndLabel(end)}. ` : ""}
                                            Nu vom mai reînnoi donația după perioada curentă.
                                        </p>
                                        <MonthlyStopSubmit label="Confirmă oprirea reînnoirii" />
                                    </form>
                                </details>
                            )}
                            {notice && !accepted.has(monthlyNoticeId(subscription.id, notice)) ? (
                                <form action={retryMonthlyCancellationEmail}>
                                    <input type="hidden" name="subscriptionId" value={subscription.id} />
                                    <MonthlyStopSubmit label="Trimite din nou confirmarea" />
                                </form>
                            ) : null}
                        </div>
                    )
                })}
                <p className="text-sm text-neutral-600">
                    Nu găsești donația? Verifică dacă ești în cont cu adresa de la plată sau scrie-ne la{" "}
                    <a className="underline" href="mailto:contact@visuripehartie.ro">contact@visuripehartie.ro</a>.
                </p>
            </CardContent>
        </Card>
    )
}
