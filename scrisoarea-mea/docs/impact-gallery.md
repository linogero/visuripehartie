# Impact gallery

The public gallery, proof detail, and `/api/public/impact` share the same gate: a fulfilled/public letter, its aggregate proof approval, and at least one approved, usable upload. Approved legacy placeholders remain in the database, not on the public gallery. Do not treat generated placeholder graphics as proof.

The title comes from the approved list of requested items (legacy fallback: the public wishlist). The donor's payment name is not looked up or published. In Admin → Scrisori → the letter, use the Impact section to add only a verified benefactor's agreed public display name, or clear the field for anonymous attribution. Enter the handover date only when confirmed. Without a recorded delivery date, the gallery explicitly labels the proof upload date instead.

Before releasing the admin attribution form, apply the additive, idempotent `prisma/migrations-manual/impact-attribution.sql` through the usual database change process to the intended Turso database. Review it in a preview database first. This migration adds one optional table; it does not edit donations, letters, proofs, or profiles. Without the table, the gallery renders anonymously and the admin attribution form is hidden. Rolling back application code does not require dropping the table.

After settlement: verify that a pending/unapproved proof is not on either public route; approve a real anonymized media file and verify the card, detail and its date. Check that submitting an approved adult display name shows it on both routes, clearing the name restores anonymity, and proof media and donations remain unchanged.

The homepage, Fapte și Cifre, public partner profiles, and facts API use the same eligibility and count each verified wish once, regardless of the number of approved files. A funded or externally fulfilled wish without a usable approved upload is not counted.
