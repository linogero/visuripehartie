"use server"

import { SITE_URL } from "@/lib/seo/site"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import { ensureMonthlyPrice, isMonthlyAmount } from "@/lib/monthly-subscription"

import { redirect } from "next/navigation"
import { getSession, requireDonor } from "@/lib/auth"
import {
    isProfileOwnerId,
    isStripeSubscriptionId,
    MONTHLY_OWNER_KEY,
    monthlyStopPortalParams,
} from "@/lib/monthly-management"

type StartResult = { success: true; url: string } | { success: false; error: string }

export async function startMonthlySubscription(amount: number): Promise<StartResult> {
    if (!isStripeConfigured()) {
        return { success: false, error: "Plățile cu cardul nu sunt disponibile momentan." }
    }
    if (!isMonthlyAmount(amount)) {
        return { success: false, error: "Alege 10, 25 sau 50 lei pe lună." }
    }

    try {
        const priceId = await ensureMonthlyPrice(amount)
        const user = await getSession()
        const ownerMetadata: Record<string, string> = {}
        if (user?.emailVerified && (user.role === "DONOR" || user.role === "SPONSOR") &&
            isProfileOwnerId(user.id)) {
            ownerMetadata[MONTHLY_OWNER_KEY] = user.id
        }
        const checkout = await getStripe().checkout.sessions.create({
            mode: "subscription",
            locale: "ro",
            billing_address_collection: "auto",
            phone_number_collection: { enabled: false },
            line_items: [{ price: priceId, quantity: 1 }],
            metadata: {
                kind: "monthly_support",
                amount: String(amount),
            },
            subscription_data: {
                description: "Donație lunară pentru funcționarea Visuri pe hârtie",
                metadata: {
                    kind: "monthly_support",
                    amount: String(amount),
                    ...ownerMetadata,
                },
            },
            custom_text: {
                submit: {
                    message: "Abonament lunar, separat de donația pentru o scrisoare. Îl poți opri oricând.",
                },
            },
            success_url: `${SITE_URL}/donatie-lunara/confirmare?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${SITE_URL}/donatie-lunara?suma=${amount}`,
        })

        if (!checkout.url) {
            return { success: false, error: "Abonamentul nu a putut fi inițiat. Încearcă din nou." }
        }
        return { success: true, url: checkout.url }
    } catch (error) {
        console.error("[stripe] monthly subscription failed", error)
        return { success: false, error: "Abonamentul nu a putut fi inițiat. Încearcă din nou." }
    }
}

export async function openMonthlyPortal(formData: FormData) {
    const sessionId = String(formData.get("sessionId") || "")
    if (!sessionId || !isStripeConfigured()) return

    const stripe = getStripe()
    const checkout = await stripe.checkout.sessions.retrieve(sessionId)
    const customerId = typeof checkout.customer === "string" ? checkout.customer : checkout.customer?.id
    if (!customerId) return

    const configs = await stripe.billingPortal.configurations.list({ limit: 1, active: true })
    let configuration = configs.data[0]?.id
    if (!configuration) {
        const created = await stripe.billingPortal.configurations.create({
            features: {
                subscription_cancel: { enabled: true, mode: "at_period_end" },
                payment_method_update: { enabled: true },
                invoice_history: { enabled: true },
            },
        })
        configuration = created.id
    }

    const portal = await stripe.billingPortal.sessions.create({
        customer: customerId,
        configuration,
        return_url: `${SITE_URL}/donatie-lunara`,
    })
    redirect(portal.url)
}

export async function stopMonthlyDonation(formData: FormData) {
    const user = await requireDonor()
    const subscriptionId = String(formData.get("subscriptionId") || "")
    if (!isStripeConfigured() || !isStripeSubscriptionId(subscriptionId)) {
        redirect("/profil?donatie=eroare#donatie-lunara")
    }

    let portalUrl: string
    try {
        const stripe = getStripe()
        const subscription = await stripe.subscriptions.retrieve(subscriptionId)
        const returnUrl = SITE_URL + "/profil?donatie=" + encodeURIComponent(subscription.id) + "#donatie-lunara"
        const params = monthlyStopPortalParams(subscription, user.id, returnUrl)
        if (!params) throw new Error("Unmanaged monthly subscription")
        const portal = await stripe.billingPortal.sessions.create(params)
        portalUrl = portal.url
    } catch {
        // Do not expose Stripe errors or subscription identifiers to an unverified caller.
        redirect("/profil?donatie=eroare#donatie-lunara")
    }
    redirect(portalUrl)
}
