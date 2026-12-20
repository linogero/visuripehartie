"use server"

import { generateForm230, getForm230FiscalYear } from "@/lib/pdf/generators"
import prisma from "@/lib/prisma"
import { form230Schema } from "@/lib/validations/form230"
import { FORM230_RECEIPT_COOKIE, FORM230_RECEIPT_PATH, FORM230_RECEIPT_SECONDS, makeForm230Receipt } from "@/lib/form230-receipt"
import { redirect } from "next/navigation"
import { checkRateLimit } from "@/lib/rate-limit"
import { headers, cookies } from "next/headers"

function str(formData: FormData, key: string) {
    const value = formData.get(key)
    return typeof value === "string" ? value.trim() : ""
}

export async function submitForm230(formData: FormData) {
    if (formData.get("_hp")) {
        return { error: "Cererea nu a putut fi trimisă." }
    }

    const headerList = await headers()
    const ip = headerList.get("x-forwarded-for") || "unknown"
    if (!checkRateLimit(ip)) {
        return { error: "Prea multe cereri. Încearcă mai târziu." }
    }

    const parsed = form230Schema.safeParse({
        firstName: str(formData, "firstName"),
        lastName: str(formData, "lastName"),
        fatherInitial: str(formData, "fatherInitial"),
        cnp: str(formData, "cnp"),
        email: str(formData, "email").toLowerCase(),
        phone: str(formData, "phone"),
        street: str(formData, "street"),
        streetNumber: str(formData, "streetNumber"),
        bloc: str(formData, "bloc"),
        scara: str(formData, "scara"),
        etaj: str(formData, "etaj"),
        apartament: str(formData, "apartament"),
        county: str(formData, "county"),
        city: str(formData, "city"),
        postalCode: str(formData, "postalCode"),
        signatureBase64: str(formData, "signature"),
        optionTwoYears: formData.get("optionTwoYears") === "on",
        shareDataWithBeneficiary: formData.get("shareDataWithBeneficiary") === "on",
        consentTerms: formData.get("consentTerms") === "on",
        consentPrivacy: formData.get("consentPrivacy") === "on",
    })
    if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Verifică datele formularului." }
    const raw = parsed.data
    const secret = process.env.BETTER_AUTH_SECRET
    if (!secret) return { error: "Formularul nu poate fi generat momentan. Încearcă mai târziu." }

    let fiscalYear: number
    let pdfBytes: Uint8Array
    try {
        fiscalYear = getForm230FiscalYear()
        if (str(formData, "fiscalYear") !== String(fiscalYear)) {
            return { error: "Anul fiscal s-a schimbat. Reîncarcă pagina și verifică anul înainte de semnare." }
        }
        pdfBytes = await generateForm230({ ...raw, fiscalYear })
    } catch (error) {
        if (error instanceof Error && error.name === "Form230SignatureError") {
            return { error: "Semnătura nu a putut fi citită. Șterge-o și semnează din nou." }
        }
        return { error: "PDF-ul nu a putut fi completat integral. Verifică datele sau contactează echipa." }
    }

    const pdfBase64 = Buffer.from(pdfBytes).toString("base64")
    const pdfDataUrl = `data:application/pdf;base64,${pdfBase64}`

    const addressLine = [
        `str. ${raw.street} nr. ${raw.streetNumber}`,
        raw.bloc ? `bl. ${raw.bloc}` : null,
        raw.scara ? `sc. ${raw.scara}` : null,
        raw.etaj ? `et. ${raw.etaj}` : null,
        raw.apartament ? `ap. ${raw.apartament}` : null,
    ]
        .filter(Boolean)
        .join(", ")

    const record = await prisma.taxRedirectionRequest.create({
        data: {
            type: "INDIVIDUAL_230",
            year: fiscalYear,
            email: raw.email,
            phone: raw.phone,
            firstName: raw.firstName,
            lastName: raw.lastName,
            fatherInitial: raw.fatherInitial,
            cnp: raw.cnp,
            county: raw.county,
            city: raw.city,
            address: addressLine,
            street: raw.street,
            streetNumber: raw.streetNumber,
            bloc: raw.bloc,
            scara: raw.scara,
            etaj: raw.etaj,
            apartament: raw.apartament,
            postalCode: raw.postalCode,
            signatureUrl: raw.signatureBase64,
            pdfUrl: pdfDataUrl,
            status: "SUBMITTED",
            consentTerms: true,
            consentPrivacy: true,
        },
    })

    ;(await cookies()).set(FORM230_RECEIPT_COOKIE, makeForm230Receipt(record.id, secret), {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
        path: FORM230_RECEIPT_PATH, maxAge: FORM230_RECEIPT_SECONDS,
    })
    redirect(FORM230_RECEIPT_PATH)
}

/** @deprecated Use submitDirectSponsorship / submitForm177Prep from sponsorship-actions */
export async function submitForm177() {
    throw new Error(
        "Fluxul vechi Formular 177 a fost înlocuit. Folosește pagina /directioneaza-20."
    )
}
