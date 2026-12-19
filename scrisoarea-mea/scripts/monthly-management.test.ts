import assert from "node:assert/strict"
import test from "node:test"
import type Stripe from "stripe"
import {
    canStopMonthlyRenewal,
    isProfileOwnerId,
    isStripeSubscriptionId,
    MONTHLY_OWNER_KEY,
    monthlyPortalLoginUrl,
    monthlyStopPortalParams,
    ownsMonthlySubscription,
} from "../src/lib/monthly-management"

const profile = "donor_one"
const returnUrl = "https://www.visuripehartie.ro/profil?donatie=sub_recurring1#donatie-lunara"

function record(overrides: Partial<Stripe.Subscription> = {}): Stripe.Subscription {
    return {
        id: "sub_recurring1",
        customer: "cus_recurring1",
        status: "active",
        cancel_at_period_end: false,
        cancel_at: null,
        metadata: { kind: "monthly_support", [MONTHLY_OWNER_KEY]: profile },
        ...overrides,
    } as Stripe.Subscription
}

test("the verified owning profile gets a specific Stripe cancellation flow", () => {
    const params = monthlyStopPortalParams(record(), profile, returnUrl)
    assert.equal(params?.customer, "cus_recurring1")
    assert.equal(params?.locale, "ro")
    assert.equal(params?.flow_data?.type, "subscription_cancel")
    assert.equal(params?.flow_data?.subscription_cancel?.subscription, "sub_recurring1")
    assert.equal(params?.return_url, returnUrl)
    assert.equal(params?.flow_data?.after_completion?.redirect?.return_url, returnUrl)
})

test("another profile, guest checkout or different product cannot open this flow", () => {
    assert.equal(monthlyStopPortalParams(record(), "donor_two", returnUrl), null)
    assert.equal(monthlyStopPortalParams(record({ metadata: { kind: "monthly_support" } }), profile, returnUrl), null)
    assert.equal(ownsMonthlySubscription(record({ metadata: { kind: "other", [MONTHLY_OWNER_KEY]: profile } }), profile), false)
})

test("stopped, scheduled and incomplete subscriptions cannot be stopped again", () => {
    for (const subscription of [
        record({ cancel_at_period_end: true }),
        record({ cancel_at: 1700000000 }),
        record({ status: "canceled" }),
        record({ status: "incomplete" }),
    ]) {
        assert.equal(canStopMonthlyRenewal(subscription), false)
        assert.equal(monthlyStopPortalParams(subscription, profile, returnUrl), null)
    }
})

test("only plain validated IDs reach Stripe search and retrieval", () => {
    assert.equal(isProfileOwnerId("id-abc_123"), true)
    assert.equal(isProfileOwnerId("x' OR status:'active"), false)
    assert.equal(isStripeSubscriptionId("sub_recurring1"), true)
    assert.equal(isStripeSubscriptionId("sub_as/df"), false)
})

test("the legacy fallback accepts only a Stripe-hosted portal login URL", () => {
    assert.equal(monthlyPortalLoginUrl("https://billing.stripe.com/p/login/test_ABC-123"), "https://billing.stripe.com/p/login/test_ABC-123")
    for (const url of ["", "http://billing.stripe.com/p/login/test_123", "https://billing.stripe.com.evil.example/p/login/test_123", "https://billing.stripe.com/p/login/test_123?prefilled_email=x", "https://evil@billing.stripe.com/p/login/test_123"]) {
        assert.equal(monthlyPortalLoginUrl(url), null)
    }
})
