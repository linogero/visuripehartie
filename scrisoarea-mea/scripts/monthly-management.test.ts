import assert from "node:assert/strict"
import test from "node:test"
import type Stripe from "stripe"
import {
    canStopMonthlyRenewal, isProfileOwnerId, isStripeSubscriptionId, MONTHLY_OWNER_KEY,
    MONTHLY_STOP_NOTICE_KEY, monthlyNoticeId, monthlyPortalLoginUrl, ownsLegacyMonthlySubscription,
    ownsMonthlySubscription,
} from "../src/lib/monthly-management"
import { runMonthlyStop } from "../src/lib/monthly-stop-flow"

const profile = "donor_one"
const email = "donor@example.test"
const period = 1800000000

function record(overrides: Partial<Stripe.Subscription> = {}): Stripe.Subscription {
    return {
        id: "sub_recurring1",
        customer: "cus_recurring1",
        status: "active",
        cancel_at_period_end: false,
        cancel_at: null,
        metadata: { kind: "monthly_support", [MONTHLY_OWNER_KEY]: profile },
        items: { data: [{ current_period_end: period }] },
        ...overrides,
    } as Stripe.Subscription
}

test("Stripe metadata binds new donations to their verified application account", () => {
    assert.equal(ownsMonthlySubscription(record(), profile), true)
    assert.equal(ownsMonthlySubscription(record(), "donor_two"), false)
    assert.equal(ownsMonthlySubscription(record({ metadata: { kind: "other", [MONTHLY_OWNER_KEY]: profile } }), profile), false)
})

test("legacy fallback requires matching verified billing address and customer, never overrides a Stripe owner", () => {
    const sub = record({ metadata: { kind: "monthly_support" } })
    const saved = { stripeSubscriptionId: sub.id, stripeCustomerId: "cus_recurring1", donorEmail: " DONOR@example.test " }
    assert.equal(ownsLegacyMonthlySubscription(sub, email, saved, email), true)
    assert.equal(ownsLegacyMonthlySubscription(sub, email, saved, "different@example.test"), false)
    assert.equal(ownsLegacyMonthlySubscription(sub, email, { ...saved, stripeCustomerId: "cus_other" }, email), false)
    assert.equal(ownsLegacyMonthlySubscription(sub, email, { ...saved, stripeSubscriptionId: "sub_other" }, email), false)
    assert.equal(ownsLegacyMonthlySubscription(record(), email, saved, email), false)
})

test("normal cancel updates Stripe at the period end, then notifies without redirecting there", async () => {
    let calls = 0
    const status = await runMonthlyStop("sub_recurring1", false, {
        async retrieveOwned() { return record() },
        async schedule(id, params) {
            assert.equal(id, "sub_recurring1")
            assert.deepEqual(params, { cancel_at_period_end: true, metadata: { [MONTHLY_STOP_NOTICE_KEY]: String(period) } })
            calls++
            return record({ cancel_at_period_end: true, cancel_at: period, metadata: { [MONTHLY_STOP_NOTICE_KEY]: String(period) } })
        },
        async notify(subscription, end) {
            assert.equal(calls, 1)
            assert.equal(monthlyNoticeId(subscription.id, end), `monthly-stop-sub_recurring1-${period}`)
            calls++
        },
    })
    assert.equal(status, "oprita")
    assert.equal(calls, 2)
})

test("wrong owner and subscriptions already stopped cannot change payments or send email", async () => {
    for (const [sub, expected] of [[null, "eroare"], [record({ cancel_at: period }), "deja-oprita"]] as const) {
        const status = await runMonthlyStop("sub_recurring1", false, {
            async retrieveOwned() { return sub },
            async schedule() { throw new Error("Must not call Stripe update") },
            async notify() { assert.fail("Must not send email") },
        })
        assert.equal(status, expected)
    }
})

test("notification is never sent when Stripe fails to confirm the cancellation", async () => {
    const status = await runMonthlyStop("sub_recurring1", false, {
        async retrieveOwned() { return record() },
        async schedule() { throw Error("failed") },
        async notify() { assert.fail("Must not send email") },
    })
    assert.equal(status, "eroare")
})

test("a timeout after Stripe committed can recover and retry email without rescheduling", async () => {
    const stopped = record({ cancel_at_period_end: true, metadata: { [MONTHLY_STOP_NOTICE_KEY]: String(period) } })
    let reads = 0, schedules = 0, notices = 0
    const deps = {
        async retrieveOwned() { return ++reads === 1 ? record() : stopped },
        async schedule(): Promise<Stripe.Subscription> { schedules++; throw new Error("timed out") },
        async notify() { if (++notices === 1) throw Error("mail timed out") },
    }
    assert.equal(await runMonthlyStop(stopped.id, false, deps), "email-nereusit")
    assert.equal(await runMonthlyStop(stopped.id, true, deps), "oprita")
    assert.equal(schedules, 1)
    assert.equal(notices, 2)
})

test("already scheduled and incomplete subscriptions cannot be stopped again", () => {
    for (const sub of [record({ cancel_at_period_end: true }), record({ cancel_at: period }),
        record({ status: "canceled" }), record({ status: "incomplete" })]) {
        assert.equal(canStopMonthlyRenewal(sub), false)
    }
})

test("only plain validated IDs reach Stripe search and retrieval", () => {
    assert.equal(isProfileOwnerId("id-abc_123"), true)
    assert.equal(isProfileOwnerId("x' OR status:'active"), false)
    assert.equal(isStripeSubscriptionId("sub_recurring1"), true)
    assert.equal(isStripeSubscriptionId("sub_as/df"), false)
})

test("guest route only accepts a Stripe-hosted portal login URL", () => {
    assert.equal(monthlyPortalLoginUrl("https://billing.stripe.com/p/login/test_ABC-123"), "https://billing.stripe.com/p/login/test_ABC-123")
    for (const url of ["", "http://billing.stripe.com/p/login/test_123", "https://billing.stripe.com.evil.example/p/login/test_123", "https://billing.stripe.com/p/login/test_123?prefilled_email=x"]) {
        assert.equal(monthlyPortalLoginUrl(url), null)
    }
})
