"use server"

import { SITE_URL } from "@/lib/seo/site"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import { ensureMonthlyPrice, isMonthlyAmount } from "@/lib/monthly-subscription"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { stopOwnedMonthlyDonation } from "@/lib/monthly-stop"
import type { MonthlyStopResult } from "@/lib/monthly-stop-flow"
import { getSession, requireDonor } from "@/lib/auth"
import {
    isProfileOwnerId,
    isStripeSubscriptionId,
    MONTHLY_OWNER_KEY,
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

async function updateMonthlyDonation(formData: FormData, retryEmail: boolean) {
    const user = await requireDonor()
    const subscriptionId = formData.get("subscriptionId")
    let result: MonthlyStopResult = "eroare"
    if (typeof subscriptionId === "string" && isStripeSubscriptionId(subscriptionId)) {
        try {
            result = await stopOwnedMonthlyDonation(user, subscriptionId, retryEmail)
        } catch {
            console.error("[monthly-stop] could not verify subscription state")
        }
    }
    revalidatePath("/profil")
    redirect(`/profil?donatie=${result}#donatie-lunara`)
}

export async function stopMonthlyDonation(formData: FormData) {
    if (formData.get("confirm") !== "yes") redirect("/profil?donatie=eroare#donatie-lunara")
    return updateMonthlyDonation(formData, false)
}

export async function retryMonthlyCancellationEmail(formData: FormData) {
    return updateMonthlyDonation(formData, true)
}
