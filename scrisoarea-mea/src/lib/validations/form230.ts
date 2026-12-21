import { z } from "zod"
import { validateCNP } from "./ro-tax"

const required = (label: string, max: number) => z.string().trim()
    .min(1, `Completează ${label}.`)
    .max(max, `Câmpul ${label} este prea lung.`)
    .regex(/^[^\x00-\x1f\x7f]+$/u, `Verifică valoarea din câmpul ${label}.`)

const optional = (max: number) => z.string().trim().max(max, "Un câmp opțional este prea lung.")
    .regex(/^[^\x00-\x1f\x7f]*$/u, "Verifică valoarea din câmpul opțional.")

export const form230Schema = z.object({
    firstName: required("prenumele", 90),
    lastName: required("numele", 90),
    fatherInitial: z.string().trim().regex(/^\p{L}?$/u, "Introdu o singură literă pentru inițiala tatălui, dacă se aplică.").transform(s => s.toUpperCase()),
    cnp: z.string().trim().refine(s => /^[1-9]\d{12}$/.test(s) && validateCNP(s), "CNP-ul introdus nu este valid."),
    email: z.string().trim().max(120, "Adresa de email este prea lungă.").email("Introdu o adresă de email validă.").transform(s => s.toLowerCase()),
    phone: optional(26).refine(s => !s || (/^\+?[\d ().-]+$/.test(s) && s.replace(/\D/g, "").length >= 7), "Verifică numărul de telefon."),
    street: required("strada", 100),
    streetNumber: required("numărul străzii", 12),
    bloc: optional(10),
    scara: optional(8),
    etaj: optional(8),
    apartament: optional(8),
    county: required("județul sau sectorul", 35),
    city: required("localitatea", 80),
    postalCode: optional(6).refine(s => !s || /^\d{6}$/.test(s), "Codul poștal trebuie să conțină 6 cifre."),
    signatureBase64: z.string().max(650_000, "Semnătura este prea mare.").regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, "Semnează formularul înainte de trimitere."),
    optionTwoYears: z.boolean(),
    shareDataWithBeneficiary: z.boolean(),
    consentTerms: z.boolean().refine(Boolean, "Acceptă termenii pentru a trimite formularul."),
    consentPrivacy: z.boolean().refine(Boolean, "Confirmă că ai citit politica de confidențialitate."),
})
