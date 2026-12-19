"use server"

import { randomUUID, randomBytes } from "crypto"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import sharp from "sharp"
import prisma from "@/lib/prisma"
import { affirmation, requireActiveVolunteer, requireVolunteerAdmin, textField, todayRomania, validDay } from "@/lib/volunteer-access"
import { serializeWishlistItems } from "@/lib/letter-items"
import { LetterModeration } from "@/lib/letter-moderation"

const adminPath = "/admin/voluntari"
const volunteerPath = "/voluntariat"
function refresh() {
    revalidatePath(adminPath)
    revalidatePath(volunteerPath)
}

export async function inviteVolunteer(form: FormData) {
    await requireVolunteerAdmin()
    const email = textField(form, "email", 254).toLowerCase()
    const name = textField(form, "name", 150)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalid.")
    await prisma.volunteer.create({ data: { email, name } })
    refresh()
}

export async function prepareVolunteer(id: string, form: FormData) {
    await requireVolunteerAdmin()
    const contractDate = textField(form, "contractDate", 10)
    const startDate = textField(form, "startDate", 10)
    const endDate = textField(form, "endDate", 10)
    if (![contractDate, startDate, endDate].every(validDay) || contractDate > startDate || startDate > endDate) {
        throw new Error("Perioadă contractuală invalidă.")
    }
    const updated = await prisma.volunteer.updateMany({
        where: { id, status: "INVITED" },
        data: {
            identification: textField(form, "identification", 200),
            contractNumber: textField(form, "contractNumber", 60),
            contractDate, startDate, endDate,
            coordinator: textField(form, "coordinator", 150),
            representative: textField(form, "representative", 150),
            hostName: textField(form, "hostName", 180),
            hostAddress: textField(form, "hostAddress", 250),
            hostCui: textField(form, "hostCui", 30),
        },
    })
    if (!updated.count) throw new Error("Contractul nu mai poate fi modificat.")
    refresh()
}

export async function activateVolunteer(id: string, form: FormData) {
    await requireVolunteerAdmin()
    affirmation(form, "signed")
    const v = await prisma.volunteer.findUniqueOrThrow({ where: { id } })
    if (v.status !== "INVITED" || !v.contractNumber || !v.contractDate || !v.identification ||
        !v.startDate || !v.endDate || !v.coordinator || !v.representative ||
        !v.hostName || !v.hostAddress || !v.hostCui || v.endDate < todayRomania() ||
        v.contractDate > todayRomania()) throw new Error("Completează și verifică documentele înainte de activare.")
    const user = await prisma.user.findUnique({ where: { email: v.email } })
    if (!user?.emailVerified || user.role !== "DONOR") throw new Error("Este necesar un cont standard cu email verificat.")
    const result = await prisma.volunteer.updateMany({
        where: { id, status: "INVITED", updatedAt: v.updatedAt },
        data: { userId: user.id, status: "ACTIVE", signedConfirmedAt: new Date() },
    })
    if (!result.count) throw new Error("Înregistrarea a fost modificată. Reîncarcă pagina.")
    refresh()
}

export async function suspendVolunteer(id: string) {
    await requireVolunteerAdmin()
    await prisma.volunteer.updateMany({ where: { id, status: { in: ["INVITED", "ACTIVE"] } }, data: { status: "SUSPENDED" } })
    refresh()
}

export async function createOutreach(form: FormData) {
    const v = await requireActiveVolunteer()
    const contactEmail = textField(form, "contactEmail", 254)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new Error("Email instituțional invalid.")
    const cui = textField(form, "cui", 30).replace(/^RO\s*/i, "").replace(/\s/g, "")
    if (!/^\d{2,10}$/.test(cui)) throw new Error("CUI invalid. Folosește CUI-ul entității juridice responsabile.")
    await prisma.volunteerOutreach.create({ data: {
        volunteerId: v.id,
        name: textField(form, "name", 180),
        cui,
        county: textField(form, "county", 80),
        city: textField(form, "city", 100),
        contactName: textField(form, "contactName", 120),
        contactEmail,
        contactPhone: textField(form, "contactPhone", 40, false) || null,
        notes: textField(form, "notes", 500, false) || null,
    } })
    refresh()
}

export async function updateOutreach(id: string, form: FormData) {
    const v = await requireActiveVolunteer()
    const status = textField(form, "status", 30)
    if (!["CONTACTED", "WAITING", "CONFIRMED", "DECLINED"].includes(status)) throw new Error("Status invalid.")
    const result = await prisma.volunteerOutreach.updateMany({
        where: { id, volunteerId: v.id },
        data: { contactStatus: status, notes: textField(form, "notes", 500, false) || null },
    })
    if (!result.count) throw new Error("Contact indisponibil.")
    refresh()
}

export async function submitVolunteerLetter(outreachId: string, form: FormData) {
    const v = await requireActiveVolunteer()
    const outreach = await prisma.volunteerOutreach.findFirst({ where: { id: outreachId, volunteerId: v.id, contactStatus: "CONFIRMED" } })
    if (!outreach) throw new Error("Este necesară o confirmare din partea instituției.")
    affirmation(form, "redacted")
    affirmation(form, "authorized")
    const age = Number(textField(form, "childAge", 2))
    if (!Number.isInteger(age) || age < 1 || age > 21) throw new Error("Vârstă invalidă.")
    const childAlias = textField(form, "childAlias", 40)
    const story = textField(form, "story", 3000)
    const wishList = textField(form, "wishList", 500)
    const authorization = textField(form, "authorization", 500)
    const file = form.get("image")
    if (!(file instanceof File) || file.size < 1 || file.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Încarcă o imagine JPEG/PNG/WebP anonimizată, maximum 3 MB.")
    }
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 })
    const metadata = await source.metadata()
    if (!["jpeg", "png", "webp"].includes(metadata.format || "") || (metadata.pages || 1) > 1) throw new Error("Imagine neacceptată.")
    const image = await source.rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer()
    if (image.length > 700_000) throw new Error("Imaginea procesată este prea mare. Redimensioneaz-o și încearcă din nou.")
    // Re-check after processing to prevent upload after suspension.
    await requireActiveVolunteer()
    await prisma.volunteerLetterIntake.create({ data: {
        outreachId, childAlias, childAge: age, story, wishList, authorization, image: new Uint8Array(image),
    } })
    refresh()
}

export async function logVolunteerWork(form: FormData) {
    const v = await requireActiveVolunteer()
    const day = textField(form, "day", 10)
    const minutes = Number(textField(form, "minutes", 4))
    if (!validDay(day) || day < v.startDate! || day > v.endDate! || day > todayRomania() ||
        !Number.isInteger(minutes) || minutes < 1 || minutes > 720) throw new Error("Ziua sau durata nu este validă.")
    const activity = textField(form, "activity", 500)
    const previous = await prisma.volunteerWorkLog.findUnique({ where: { volunteerId_day: { volunteerId: v.id, day } } })
    if (previous) {
        const updated = await prisma.volunteerWorkLog.updateMany({ where: { id: previous.id, status: "REJECTED" }, data: {
            minutes, activity, status: "PENDING", reviewNote: null, reviewedById: null, reviewedAt: null,
        } })
        if (!updated.count) throw new Error("Există deja un pontaj pentru ziua respectivă.")
    } else await prisma.volunteerWorkLog.create({ data: { volunteerId: v.id, day, minutes, activity } })
    refresh()
}

export async function reviewVolunteerWork(id: string, form: FormData) {
    const admin = await requireVolunteerAdmin()
    const status = textField(form, "status", 20)
    if (!["APPROVED", "REJECTED"].includes(status)) throw new Error("Decizie invalidă.")
    const note = textField(form, "note", 500, status === "REJECTED")
    const updated = await prisma.volunteerWorkLog.updateMany({ where: { id, status: "PENDING" }, data: {
        status, reviewNote: note || null, reviewedById: admin.id, reviewedAt: new Date(),
    } })
    if (!updated.count) throw new Error("Pontajul a fost deja verificat.")
    refresh()
}

export async function rejectVolunteerLetter(id: string, form: FormData) {
    const admin = await requireVolunteerAdmin()
    const updated = await prisma.volunteerLetterIntake.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "REJECTED", reviewNote: textField(form, "note", 500), reviewedById: admin.id, reviewedAt: new Date(), image: new Uint8Array() },
    })
    if (!updated.count) throw new Error("Scrisoarea a fost deja verificată.")
    refresh()
}

export async function verifyOutreachInstitution(outreachId: string, form: FormData) {
    await requireVolunteerAdmin()
    affirmation(form, "verified")
    const outreach = await prisma.volunteerOutreach.findUniqueOrThrow({ where: { id: outreachId } })
    if (outreach.contactStatus !== "CONFIRMED") throw new Error("Contactul nu este confirmat.")
    const candidates = await prisma.institution.findMany({ where: { cui: { not: null } }, select: { cui: true } })
    if (candidates.some(i => i.cui?.replace(/^RO\s*/i, "").replace(/\s/g, "") === outreach.cui)) {
        throw new Error("Există deja o instituție cu acest CUI; verific-o în Parteneri.")
    }
    const institutionType = textField(form, "institutionType", 40)
    if (!["ORFELINAT", "CASA_DE_COPII", "CENTRU_PLASAMENT", "ONG", "FUNDATIE", "ALTUL"].includes(institutionType)) throw new Error("Tip invalid.")
    await prisma.institution.create({ data: {
        name: textField(form, "legalName", 180),
        publicName: textField(form, "publicName", 180),
        slug: "institutie-" + randomUUID(),
        cui: outreach.cui, institutionType: institutionType as "ORFELINAT" | "CASA_DE_COPII" | "CENTRU_PLASAMENT" | "ONG" | "FUNDATIE" | "ALTUL",
        county: outreach.county, city: outreach.city, contactName: outreach.contactName,
        contactEmail: outreach.contactEmail.toLowerCase(), contactPhone: outreach.contactPhone,
        addressPrivate: textField(form, "address", 200), representativeRole: textField(form, "representativeRole", 100),
        verified: true,
    } })
    refresh()
    revalidatePath("/admin/partners")
}

export async function linkOutreachPartner(id: string, form: FormData) {
    await requireVolunteerAdmin()
    affirmation(form, "confirmed")
    const institution = await prisma.institution.findUniqueOrThrow({where:{id}})
    if (!institution.verified || !institution.contactEmail) throw new Error("Instituția nu este verificată.")
    const email = institution.contactEmail.toLowerCase()
    const user = await prisma.user.findUnique({where:{email}})
    if (!user?.emailVerified || user.role !== "DONOR" || user.institutionId) throw new Error("Este necesar un cont standard verificat, pe adresa oficială.")
    if (await prisma.volunteer.findUnique({where:{userId:user.id}})) throw new Error("Contul de voluntar nu poate fi promovat în partener.")
    const result = await prisma.user.updateMany({where:{id:user.id,role:"DONOR",institutionId:null,emailVerified:true},data:{role:"PARTNER",institutionId:id}})
    if (!result.count) throw new Error("Contul a fost modificat.")
    revalidatePath("/admin/partners")
    refresh()
}

export async function importVolunteerLetter(id: string, form: FormData) {
    const admin = await requireVolunteerAdmin()
    affirmation(form, "verified")
    const institutionId = textField(form, "institutionId", 100)
    const intake = await prisma.volunteerLetterIntake.findUniqueOrThrow({ where: { id }, include: { outreach: true } })
    const institution = await prisma.institution.findUnique({ where: { id: institutionId } })
    if (!institution?.verified || !institution.cui || institution.cui.replace(/^RO\s*/i, "").replace(/\s/g, "") !== intake.outreach.cui) {
        throw new Error("Instituția trebuie verificată și să aibă CUI-ul confirmat în dosar.")
    }
    const wishes = intake.wishList.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean)
    if (!wishes.length || wishes.length > 5 || wishes.some(x => x.length > 100)) throw new Error("Sunt permise 1-5 obiecte (maxim 100 caractere per obiect).")
    const scrisoareId = randomUUID()
    await prisma.$transaction(async tx => {
        const updated = await tx.volunteerLetterIntake.updateMany({
            where: { id, status: "PENDING", scrisoareId: null },
            data: { status: "IMPORTED", scrisoareId, reviewedById: admin.id, reviewedAt: new Date() },
        })
        if (!updated.count) throw new Error("Scrisoarea a fost deja procesată.")
        await tx.scrisoare.create({ data: {
            id: scrisoareId,
            publicCode: "VOL-" + scrisoareId.slice(0, 12),
            institutionId, childFirstName: intake.childAlias, childLastName: "P.", childAge: intake.childAge,
            childStory: intake.story, wishList: wishes.join(", "),
            items: serializeWishlistItems(wishes.map(name => ({ name, size: "", quantity: 1, submittedEstimatedPrice: 0, adminApprovedPrice: null }))),
            originalImgUrl: "/api/voluntariat/media/" + id,
            mediaType: "IMAGE", category: "ALTCEVA", targetAmount: 1, submittedTargetAmount: 0,
            moderationStatus: LetterModeration.PENDING_REVIEW, status: "NOU",
        } })
    })
    refresh()
    revalidatePath("/admin/scrisori")
    redirect("/admin/scrisori/" + scrisoareId)
}

export async function completeVolunteer(id: string) {
    await requireVolunteerAdmin()
    const v = await prisma.volunteer.findUniqueOrThrow({ where: { id } })
    if (!v.signedConfirmedAt || !["ACTIVE", "SUSPENDED"].includes(v.status) || !v.startDate || v.startDate > todayRomania()) throw new Error("Contract inactiv.")
    await prisma.volunteer.updateMany({ where: { id, status: v.status }, data: { status: "COMPLETED" } })
    refresh()
}

export async function issueVolunteerCertificate(id: string, form: FormData) {
    const admin = await requireVolunteerAdmin()
    const v = await prisma.volunteer.findUniqueOrThrow({ where: { id }, include: { workLogs: true } })
    if (v.status !== "COMPLETED" || !v.signedConfirmedAt || v.workLogs.some(x => x.status === "PENDING")) throw new Error("Încheie contractul și verifică toate pontajele.")
    const logs = v.workLogs.filter(x => x.status === "APPROVED").sort((a,b) => a.day.localeCompare(b.day))
    const minutes = logs.reduce((sum, item) => sum + item.minutes, 0)
    if (!minutes) throw new Error("Nu există activitate aprobată.")
    await prisma.volunteerCertificate.create({ data: {
        volunteerId: id, number: textField(form, "number", 80), code: randomBytes(24).toString("base64url"),
        minutes, report: JSON.stringify(logs.map(({day, minutes, activity}) => ({day, minutes, activity}))),
        skills: textField(form, "skills", 1500), issuedById: admin.id,
    } })
    refresh()
}

export async function revokeVolunteerCertificate(id: string) {
    await requireVolunteerAdmin()
    await prisma.volunteerCertificate.updateMany({ where: { volunteerId: id, revokedAt: null }, data: { revokedAt: new Date() } })
    refresh()
}
