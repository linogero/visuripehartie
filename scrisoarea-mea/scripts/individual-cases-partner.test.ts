import assert from "node:assert/strict"
import {
    INDIVIDUAL_CASES_PARTNER_EMAIL,
    INDIVIDUAL_CASES_PUBLIC_EXPLANATION,
    INDIVIDUAL_CASES_PUBLIC_NAME,
    PROFILE_KIND_INDIVIDUAL_CASES,
    institutionPublicDisplayName,
    isIndividualCasesProfile,
    planIndividualCasesConfiguration,
    publicLetterPartnerExplanation,
} from "../src/lib/individual-cases-partner"

const institution = {
    id: "inst-1",
    name: "Asociația pentru visuri și oportunități",
    publicName: "Alt nume",
    slug: "asociatie",
    verified: false,
    profileKind: "STANDARD",
    descriptionPublic: null,
    contactEmail: INDIVIDUAL_CASES_PARTNER_EMAIL,
    users: [{ id: "user-1", email: INDIVIDUAL_CASES_PARTNER_EMAIL, role: "PARTNER" }],
}

function main() {
    assert.equal(
        institutionPublicDisplayName({
            publicName: INDIVIDUAL_CASES_PUBLIC_NAME,
            name: "Asociația pentru visuri și oportunități",
        }),
        INDIVIDUAL_CASES_PUBLIC_NAME
    )
    assert.equal(isIndividualCasesProfile("STANDARD"), false)
    assert.equal(isIndividualCasesProfile(PROFILE_KIND_INDIVIDUAL_CASES), true)
    assert.equal(
        publicLetterPartnerExplanation({ profileKind: PROFILE_KIND_INDIVIDUAL_CASES }, false),
        null
    )
    assert.equal(
        publicLetterPartnerExplanation({ profileKind: PROFILE_KIND_INDIVIDUAL_CASES }, true),
        INDIVIDUAL_CASES_PUBLIC_EXPLANATION
    )
    assert.equal(publicLetterPartnerExplanation({ profileKind: "STANDARD" }, true), null)

    const missing = planIndividualCasesConfiguration({
        email: INDIVIDUAL_CASES_PARTNER_EMAIL,
        user: null,
        institution: null,
        slugTakenByOther: false,
    })
    assert.equal(missing.status, "registration_required")

    const incompatible = planIndividualCasesConfiguration({
        email: INDIVIDUAL_CASES_PARTNER_EMAIL,
        user: {
            id: "user-1",
            email: INDIVIDUAL_CASES_PARTNER_EMAIL,
            role: "ADMIN",
            emailVerified: true,
            institutionId: "inst-1",
        },
        institution,
        slugTakenByOther: false,
    })
    assert.equal(incompatible.status, "refused")

    const ambiguous = planIndividualCasesConfiguration({
        email: INDIVIDUAL_CASES_PARTNER_EMAIL,
        user: {
            id: "user-1",
            email: INDIVIDUAL_CASES_PARTNER_EMAIL,
            role: "PARTNER",
            emailVerified: true,
            institutionId: "inst-1",
        },
        institution: {
            ...institution,
            users: [
                { id: "user-1", email: INDIVIDUAL_CASES_PARTNER_EMAIL, role: "PARTNER" },
                { id: "user-2", email: "alt@example.test", role: "PARTNER" },
            ],
        },
        slugTakenByOther: false,
    })
    assert.equal(ambiguous.status, "refused")

    const apply = planIndividualCasesConfiguration({
        email: INDIVIDUAL_CASES_PARTNER_EMAIL,
        user: {
            id: "user-1",
            email: INDIVIDUAL_CASES_PARTNER_EMAIL,
            role: "PARTNER",
            emailVerified: false,
            institutionId: "inst-1",
        },
        institution,
        slugTakenByOther: false,
    })
    assert.equal(apply.status, "apply")
    if (apply.status === "apply") {
        assert.equal(apply.data.publicName, INDIVIDUAL_CASES_PUBLIC_NAME)
        assert.equal(apply.data.profileKind, PROFILE_KIND_INDIVIDUAL_CASES)
        assert.equal(apply.emailVerified, false)
        assert.equal(apply.institutionVerified, false)
        assert.equal(apply.alreadyConfigured, false)
    }

    console.log("Individual-cases partner configuration tests passed.")
}

main()
