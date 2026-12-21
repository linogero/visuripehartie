import assert from "node:assert/strict"
import { hashPassword } from "better-auth/crypto"

async function run() {
    // All mutations, including simulated file deletion, are isolated.
    if (!/^file:\/tmp\/vph-partner-qa-[a-zA-Z0-9]+\/fixture\.db$/.test(process.env.TURSO_DATABASE_URL || "")
        || process.env.TURSO_AUTH_TOKEN) throw new Error("Disposable QA DB only")
    const { default: db } = await import("../src/lib/prisma")
    const { deleteDisabledPartner, inspectPartnerLifecycle, managedMediaUrl, setPartnerDisabled, PARTNER_MEDIA_PENDING } = await import("../src/lib/partner-lifecycle")
    const { cleanDeletedPartnerMedia } = await import("../src/lib/partner-media-cleanup")
    const { publicWishlistWhere } = await import("../src/lib/letter-moderation")
    const asset = "https://testonly.public.blob.vercel-storage.com/letters/4da4d98a-43cf-4e3a-98ba-ceed435a81bd-scan.jpg"
    const unique = "https://testonly.public.blob.vercel-storage.com/proofs/4da4d98a-43cf-4e3a-98ba-ceed435a81be-proof.jpg"
    assert.equal(managedMediaUrl(asset + "?download=1"), asset)
    assert.equal(managedMediaUrl("https://example.test/letters/x"), null)
    assert.equal(managedMediaUrl("https://testonly.public.blob.vercel-storage.com/sponsorship/4da4d98a-43cf-4e3a-98ba-ceed435a81bd.pdf"), null)
    try {
        for (const id of ["clear", "history", "protected", "other", "browser", "sharedaccount"]) {
            await db.institution.create({ data: {
                id, slug: id, name: "Partener sintetic " + id, city: "Localitate", county: "Ilfov",
                verified: true, profileKind: id === "protected" ? "INDIVIDUAL_CASES" : "STANDARD",
            } })
            await db.scrisoare.create({ data: {
                id: "letter-" + id, slug: "letter-" + id, publicCode: "QA-" + id,
                institutionId: id, wishList: "Creioane", childFirstName: "Sintetic-" + id,
                childLastName: "QA", childAge: 9, category: "RECHIZITE",
                originalImgUrl: id === "clear" || id === "other" ? asset : "https://placehold.co/600x800",
                targetAmount: 50, status: "ACTIV", moderationStatus: "approved",
            } })
        }
        await db.donation.create({ data: { id: "qa-donation", donorEmail: "fixture@example.test",
            status: "SUCCEEDED", amount: 10, scrisoareId: "letter-history" } })
        const password = await hashPassword("QA-only-password-123!")
        for (const [id, role, institutionId] of [["admin", "ADMIN", null], ["browser", "PARTNER", "browser"], ["clear", "PARTNER", "clear"], ["share", "DONOR", "sharedaccount"]] as const) {
            await db.user.create({ data: { id: "user-"+id, name: "Cont sintetic", email: id+"@example.test", role, institutionId, emailVerified: true } })
            await db.account.create({ data: { id: "account-"+id, userId: "user-"+id, providerId: "credential", accountId: "user-"+id, password } })
        }
        await db.session.create({ data: { id: "clear-session", token: "fixture-only", userId: "user-clear", expiresAt: new Date(Date.now()+3600_000) } })
        await db.volunteer.create({ data: { id: "qa-volunteer", email: "volunteer@example.test", name: "Sintetic" } })
        await db.volunteerOutreach.create({ data: { id: "qa-outreach", volunteerId: "qa-volunteer", name: "Sintetic",
            cui: "999999", county: "Ilfov", city: "Localitate", contactName: "Sintetic", contactEmail: "other@example.test" } })
        await db.volunteerLetterIntake.create({ data: { id: "qa-intake", outreachId: "qa-outreach", childAlias: "Sintetic", childAge: 9,
            story: "Test", wishList: "Creioane", authorization: "Test", image: new Uint8Array([0]), status: "IMPORTED", scrisoareId: "letter-clear" } })
        for (const id of ["clear", "browser"]) {
            await db.proofMedia.create({ data: { scrisoareId: "letter-"+id, type: "PHOTO",
                url: id === "clear" ? unique : "https://example.test/dovada.jpg", moderationStatus: "APPROVED" } })
            await db.impactAttribution.create({ data: { scrisoareId: "letter-"+id, displayName: "Sintetic" } })
            await db.update.create({ data: { scrisoareId: "letter-"+id, title: "Actualizare QA "+id, body: "Test", type: "PROOF" } })
        }
        await db.scrisoare.create({ data: { id:"browser-impact", slug:"browser-impact", publicCode:"QA-IMPACT", childFirstName:"Sintetic",
            childLastName:"QA", childAge:9, institutionId:"browser", targetAmount:50, wishList:"MingeQA", category:"ALTCEVA",
            originalImgUrl:"https://placehold.co/600x800", status:"INCHIS", moderationStatus:"fulfilled", proofApproved:true,
            proofs: { create: { type:"PHOTO", url: "https://example.test/confirmare.jpg", moderationStatus: "APPROVED" } } } })

        const visible = () => db.scrisoare.count({ where: { ...publicWishlistWhere, id: "letter-clear" } })
        assert.equal(await visible(), 1)
        assert.equal(await deleteDisabledPartner("clear","user-admin"), "protected")
        assert.equal(await setPartnerDisabled("protected","user-admin",true), false)
        assert.equal(await setPartnerDisabled("clear","user-admin",true), true)
        assert.equal(await visible(), 0)
        assert.equal(await db.session.count({ where: { userId: "user-clear" } }), 0)
        assert.equal(await db.scrisoare.count({ where: { institutionId: "clear" } }), 1)
        assert.equal(await setPartnerDisabled("clear","user-admin",false), true)
        assert.equal(await visible(), 1)
        assert.equal(await setPartnerDisabled("clear","user-admin",true), true)
        assert.equal(await setPartnerDisabled("history","user-admin",true), true)
        assert.equal(await deleteDisabledPartner("history","user-admin"), "history")
        assert.equal(await db.donation.count({ where: { id: "qa-donation", scrisoareId: "letter-history" } }), 1)
        assert.equal(await setPartnerDisabled("sharedaccount","user-admin",true), true)
        assert.equal(await deleteDisabledPartner("sharedaccount","user-admin"), "shared")
        assert.equal(await inspectPartnerLifecycle("missing"), null)
        assert.equal(await deleteDisabledPartner("clear","user-admin"), "deleted")
        assert.equal(await db.user.count({ where: { id: "user-clear" } }), 0)
        assert.equal(await db.account.count({ where: { id: "account-clear" } }), 0)
        assert.equal(await db.scrisoare.count({ where: { institutionId: "clear" } }), 0)
        assert.equal(await db.proofMedia.count({ where: { scrisoareId: "letter-clear" } }), 0)
        assert.equal(await db.impactAttribution.count({ where: { scrisoareId: "letter-clear" } }), 0)
        assert.equal(await db.update.count({ where: { scrisoareId: "letter-clear" } }), 0)
        assert.equal(await db.volunteerLetterIntake.count({ where: { id: "qa-intake" } }), 0)
        assert.equal(await db.volunteerOutreach.count({ where: { id: "qa-outreach" } }), 1)
        const removed: string[] = []
        assert.equal(await cleanDeletedPartnerMedia("clear", async () => { throw new Error("Simulated storage outage") }), 1)
        assert.equal(await db.actionLog.count({ where: { actionType: PARTNER_MEDIA_PENDING } }), 1)
        assert.equal(await cleanDeletedPartnerMedia("clear", async url => { removed.push(url) }), 1)
        assert.deepEqual(removed, [unique])
        assert.equal(await db.actionLog.count({ where: { actionType: PARTNER_MEDIA_PENDING } }), 0)
        console.log("Partner lifecycle: visibility, revocation, reactivation, protected history, transaction, shared assets and retry passed.")
    } finally { await db.$disconnect() }
}
void run().catch(error => { console.error(error); process.exitCode = 1 })
