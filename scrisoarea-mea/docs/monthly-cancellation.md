# Monthly donation cancellation

A logged-in donor or sponsor with a verified email opens Profil → Donația mea lunară. Expand the stop control and confirm. The next renewal is switched off in Stripe (at period end); completed payments are not refunded or edited. The profile remains the destination. The guest portal is still available from the public monthly donation page for a payment made without an account.

New subscriptions are bound to their logged-in account using server-generated Stripe metadata. An older record is only manageable when its exact subscription and customer match Stripe and both the checkout record and Stripe customer email match the verified profile email. An explicit different Stripe owner cannot be overridden by email. A missing or mismatched legacy record requires support.

Once Stripe confirms, the application sends a transactional confirmation. A stable per-period Resend idempotency key and an acceptance marker in ActionLog prevent repeats; a failed confirmation can be retried without modifying billing. An accepted provider ID is not a guarantee of placement in an inbox.

Before production, test with a verified sandbox donor, sandbox Stripe credentials, an isolated database, and a controlled test mailbox. Verify the app remains in the profile, Stripe has cancel_at_period_end=true, and provider logs show one accepted email for the stop; retry, email failure and legacy-owner tests must not touch real donor accounts. No schema migration is required.
