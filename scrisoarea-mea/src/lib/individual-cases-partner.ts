export const INDIVIDUAL_CASES_PARTNER_EMAIL = "parteneri@visuripehartie.ro"
export const INDIVIDUAL_CASES_PUBLIC_NAME = "Cazuri individuale — Visuri pe hârtie"
export const INDIVIDUAL_CASES_PUBLIC_EXPLANATION =
    "Scrisoare primită direct de la o familie și verificată de echipa Visuri pe hârtie."
export const INDIVIDUAL_CASES_PROFILE_DESCRIPTION =
    "Cazuri individuale gestionate de Visuri pe hârtie. Scrisorile sunt primite direct de la familii și apar public numai după verificarea și moderarea echipei."
export const INDIVIDUAL_CASES_SLUG = "cazuri-individuale-visuri-pe-hartie"

export const PROFILE_KIND_STANDARD = "STANDARD"
export const PROFILE_KIND_INDIVIDUAL_CASES = "INDIVIDUAL_CASES"

export function isIndividualCasesProfile(profileKind?: string | null) {
    return profileKind === PROFILE_KIND_INDIVIDUAL_CASES
}

export function institutionPublicDisplayName(institution: {
    publicName?: string | null
    name?: string | null
}) {
    return institution.publicName?.trim() || institution.name?.trim() || "Partener"
}

export function publicLetterPartnerExplanation(
    institution: { profileKind?: string | null },
    letterIsPubliclyModerated: boolean
) {
    if (!letterIsPubliclyModerated) return null
    if (!isIndividualCasesProfile(institution.profileKind)) return null
    return INDIVIDUAL_CASES_PUBLIC_EXPLANATION
}

type ConfigureUser = {
    id: string
    email: string
    role: string
    emailVerified: boolean
    institutionId: string | null
}

type ConfigureInstitution = {
    id: string
    name: string
    publicName: string | null
    slug: string | null
    verified: boolean
    profileKind: string | null
    descriptionPublic: string | null
    contactEmail: string | null
    users: { id: string; email: string; role: string }[]
}

export type IndividualCasesPlan =
    | {
          status: "registration_required"
          message: string
      }
    | {
          status: "refused"
          message: string
      }
    | {
          status: "apply"
          userId: string
          institutionId: string
          emailVerified: boolean
          institutionVerified: boolean
          alreadyConfigured: boolean
          data: {
              role: "PARTNER"
              publicName: string
              profileKind: string
              descriptionPublic: string
              slug: string | null
          }
      }

export function planIndividualCasesConfiguration(input: {
    email: string
    user: ConfigureUser | null
    institution: ConfigureInstitution | null
    slugTakenByOther: boolean
}): IndividualCasesPlan {
    const email = input.email.trim().toLowerCase()
    if (email !== INDIVIDUAL_CASES_PARTNER_EMAIL) {
        return {
            status: "refused",
            message: "Scriptul acceptă numai emailul exact al contului de cazuri individuale.",
        }
    }

    if (!input.user) {
        return {
            status: "registration_required",
            message:
                "Contul parteneri@visuripehartie.ro nu există. Înregistrarea normală de partener și verificarea emailului sunt încă necesare. Nu a fost creat niciun cont.",
        }
    }

    if (input.user.email.trim().toLowerCase() !== INDIVIDUAL_CASES_PARTNER_EMAIL) {
        return {
            status: "refused",
            message: "Contul găsit nu corespunde emailului exact cerut.",
        }
    }

    if (input.user.role === "ADMIN" || input.user.role === "SPONSOR") {
        return {
            status: "refused",
            message: `Contul are rol incompatibil (${input.user.role}). Rolul nu a fost modificat.`,
        }
    }

    if (!input.user.institutionId || !input.institution) {
        return {
            status: "registration_required",
            message:
                "Contul există, dar nu este asociat unui profil de partener. Înregistrarea instituțională normală este încă necesară. Nu a fost creată o instituție nouă.",
        }
    }

    if (input.institution.id !== input.user.institutionId) {
        return {
            status: "refused",
            message: "Asocierea dintre cont și instituție este ambiguă. Nu s-a modificat nimic.",
        }
    }

    const otherUsers = input.institution.users.filter((u) => u.id !== input.user!.id)
    if (otherUsers.length > 0) {
        return {
            status: "refused",
            message:
                "Instituția are și alte conturi asociate. Asocierea este ambiguă și nu a fost modificată.",
        }
    }

    const slug =
        input.institution.slug ||
        (input.slugTakenByOther ? null : INDIVIDUAL_CASES_SLUG)

    const alreadyConfigured =
        input.user.role === "PARTNER" &&
        input.institution.publicName === INDIVIDUAL_CASES_PUBLIC_NAME &&
        input.institution.profileKind === PROFILE_KIND_INDIVIDUAL_CASES &&
        input.institution.descriptionPublic === INDIVIDUAL_CASES_PROFILE_DESCRIPTION &&
        (input.institution.slug || slug) === (input.institution.slug || INDIVIDUAL_CASES_SLUG)

    return {
        status: "apply",
        userId: input.user.id,
        institutionId: input.institution.id,
        emailVerified: input.user.emailVerified,
        institutionVerified: input.institution.verified,
        alreadyConfigured,
        data: {
            role: "PARTNER",
            publicName: INDIVIDUAL_CASES_PUBLIC_NAME,
            profileKind: PROFILE_KIND_INDIVIDUAL_CASES,
            descriptionPublic: INDIVIDUAL_CASES_PROFILE_DESCRIPTION,
            slug,
        },
    }
}
