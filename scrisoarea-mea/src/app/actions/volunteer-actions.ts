"use server"

import { randomUUID, randomBytes } from "crypto"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth"
import { sendVolunteerInvitation } from "@/lib/email"
import { agreementDocument, normalizeSigner, HOST_SIGNER } from "@/lib/volunteer-agreement"
import { hashDocument, acceptanceEvidence } from "@/lib/volunteer-agreement-evidence"
import sharp from "sharp"
import { PDFDocument } from "pdf-lib"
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

// Sending is separate from the durable offer: provider failures never erase the invitation.
async function deliverInvitation(id: string) {
    const v = await prisma.volunteer.findUniqueOrThrow({where:{id},include:{agreement:true,invitation:true}})
    if (v.status !== "INVITED" || !v.agreement || v.agreement.volunteerSignedAt) throw new Error("Invitația nu este disponibilă.")
    const now = new Date()
    const result = await prisma.volunteerInvitation.updateMany({
        where:{volunteerId:id,OR:[{attemptedAt:null},{attemptedAt:{lt:new Date(now.valueOf()-30_000)}}]},
        data:{status:"SENDING",attemptedAt:now,providerId:null,sentAt:null},
    })
    if (!result.count) throw new Error("Așteaptă înainte să retrimiți invitația.")
    try {
        const response = await sendVolunteerInvitation({to:v.email,name:v.name,test:v.agreement.mode==="TEST",idempotencyKey:"volunteer-"+id+"-"+now.getTime()})
        if (!response?.id) throw new Error("Furnizorul nu a confirmat acceptarea.")
        await prisma.volunteerInvitation.updateMany({where:{volunteerId:id,attemptedAt:now},data:{status:"SENT",providerId:response.id,sentAt:new Date()}})
    } catch {
        await prisma.volunteerInvitation.updateMany({where:{volunteerId:id,attemptedAt:now},data:{status:"FAILED"}})
        refresh()
        return {ok:false, message:"Contractul a fost salvat, dar emailul nu a putut fi trimis. Deschide dosarul și retrimite invitația."}
    }
    refresh()
    return {ok:true,message:"Oferta a fost salvată. Resend a acceptat emailul pentru livrare."}
}

export async function inviteVolunteer(form: FormData) {
    const admin = await requireVolunteerAdmin()
    const email = textField(form, "email", 254).toLowerCase()
    const name = textField(form, "name", 150)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalid.")
    const terms = readOfferTerms(form, name, email)
    const existing = await prisma.volunteer.findUnique({where:{email},include:{agreement:true}})
    const expectedVolunteerId = textField(form, "existingVolunteerId", 100, false)
    if (expectedVolunteerId && expectedVolunteerId !== existing?.id) throw new Error("Invitația existentă nu corespunde adresei.")
    if (existing && (existing.status !== "INVITED" || existing.agreement || existing.signedConfirmedAt)) throw new Error("Există deja o invitație sau un contract.")
    const mode = form.get("testMode")==="on" ? "TEST" : "REAL"
    const document = (mode==="TEST" ? "TEST – DOCUMENT DEMONSTRATIV, FĂRĂ VALOARE CONTRACTUALĂ. Nu este permisă activitate reală.\n\n" : "PROIECT DE CONTRACT – necesită semnături valabile înainte de activitate.\n\n")+agreementDocument(terms)
    const now = new Date()
    const id = await prisma.$transaction(async tx => {
        const data = offerFields(terms)
        const volunteer = existing
            ? await tx.volunteer.update({where:{id:existing.id,status:"INVITED",updatedAt:existing.updatedAt},data:{...data,name}})
            : await tx.volunteer.create({data:{...data,email,name}})
        await tx.volunteerAgreement.create({data:{
            volunteerId:volunteer.id,mode,document,documentHash: hashDocument(document),hostSigner:HOST_SIGNER,hostSignerId:admin.id,hostSignedAt:now,
        }})
        await tx.volunteerInvitation.upsert({where:{volunteerId:volunteer.id},create:{volunteerId:volunteer.id},update:{status:"PENDING",attemptedAt:null}})
        return volunteer.id
    })
    const delivery = await deliverInvitation(id)
    return { ...delivery, nextPath: `${adminPath}?voluntar=${encodeURIComponent(id)}&tab=contract&invitatie=${delivery.ok ? "trimisa" : "esuata"}` }
}

function readOfferTerms(form: FormData, name: string, email: string) {
    affirmation(form,"hostSigned")
    if (normalizeSigner(textField(form,"hostSigner",150)) !== normalizeSigner(HOST_SIGNER)) throw new Error("Confirmă numele reprezentantului.")
    const startDate = textField(form,"startDate",10), endDate = textField(form,"endDate",10)
    if (![startDate,endDate].every(validDay) || startDate < todayRomania() || endDate < startDate) throw new Error("Perioadă invalidă.")
    const hostAddress = textField(form,"hostAddress",250)
    if (hostAddress.length < 10 || /^rom[aâ]nia$/i.test(hostAddress)) throw new Error("Sediul complet este obligatoriu.")
    return {name,email,contractNumber:(form.get("testMode")==="on"?"TEST-":"VOL-")+todayRomania().slice(0,4)+"-"+randomUUID().slice(0,12).toUpperCase(),startDate,endDate,
        coordinator:textField(form,"coordinator",150),coordinatorContact:textField(form,"coordinatorContact",200),
        hostName:textField(form,"hostName",180),hostCui:textField(form,"hostCui",30),hostAddress,
        schedule:textField(form,"schedule",200)}
}
function offerFields(t: ReturnType<typeof readOfferTerms>) {
    return {contractNumber:t.contractNumber,contractDate:null,startDate:t.startDate,endDate:t.endDate,coordinator:t.coordinator,
        representative:HOST_SIGNER,hostName:t.hostName,hostCui:t.hostCui,hostAddress:t.hostAddress,identification:null}
}

export async function resendVolunteerInvitation(id: string) {
    await requireVolunteerAdmin()
    return await deliverInvitation(id)
}

export async function acceptVolunteerAgreement(expectedHash: string, form: FormData) {
    const session = await getSession()
    if (!session?.emailVerified || session.role !== "DONOR") throw new Error("Este necesar un cont standard verificat.")
    affirmation(form,"signed")
    affirmation(form,"adult")
    affirmation(form,"instructed")
    const v = await prisma.volunteer.findUnique({where:{email:session.email.toLowerCase()},include:{agreement:true}})
    const agreement = v?.agreement
    if (!v || v.status!=="INVITED" || v.userId || !agreement || agreement.volunteerSignedAt || !v.startDate || !v.endDate ||
        v.endDate < todayRomania() || agreement.documentHash!==expectedHash || hashDocument(agreement.document)!==expectedHash) throw new Error("Contract indisponibil.")
    const signer = textField(form,"signer",150)
    if (normalizeSigner(signer)!==normalizeSigner(v.name)) throw new Error("Introdu numele complet din contract; contactează echipa pentru corecții.")
    const identification = agreement.mode==="TEST" ? "Domiciliu demonstrativ (TEST)" : textField(form,"identification",200)
    const signedAt = new Date()
    const acceptanceHash = acceptanceEvidence(expectedHash,signer,session.id,signedAt,identification)
    await prisma.$transaction(async tx=>{
        const accepted = await tx.volunteerAgreement.updateMany({where:{volunteerId:v.id,documentHash:expectedHash,volunteerSignedAt:null},data:{
            volunteerSigner:signer,volunteerSignerId:session.id,volunteerSignedAt:signedAt,identification,acceptanceHash,
        }})
        if (!accepted.count) throw new Error("Contract deja semnat.")
        const bound = await tx.volunteer.updateMany({where:{id:v.id,status:"INVITED",userId:null,updatedAt:v.updatedAt},data:agreement.mode==="TEST"?{
            userId:session.id,status:"ACTIVE",signedConfirmedAt:signedAt,contractDate:todayRomania(),identification,
            startDate:v.startDate! < todayRomania() ? todayRomania() : v.startDate,
        }:{identification}})
        if (!bound.count) throw new Error("Invitația a fost modificată.")
    })
    refresh()
    revalidatePath("/voluntariat/inregistrare")
}

// Interim real-account path until the qualified signing provider is connected.
export async function activateVerifiedLegalContract(id:string, form:FormData) {
    const admin=await requireVolunteerAdmin()
    affirmation(form,"legallySigned")
    const file=form.get("signedPdf")
    if (!(file instanceof File) || file.type!=="application/pdf" || file.size<1 || file.size>2*1024*1024) throw new Error("PDF semnat, maximum 2 MB.")
    const bytes=new Uint8Array(await file.arrayBuffer())
    await PDFDocument.load(bytes)
    const v=await prisma.volunteer.findUniqueOrThrow({where:{id},include:{agreement:{select:{mode:true,volunteerSignerId:true,volunteerSignedAt:true,legalConfirmedAt:true}}}})
    const a=v.agreement
    if (v.status!=="INVITED" || !a || a.mode!=="REAL" || !a.volunteerSignedAt || !a.volunteerSignerId || a.legalConfirmedAt || !v.startDate || !v.endDate || v.endDate<todayRomania()) throw new Error("Dosar indisponibil.")
    const user=await prisma.user.findUnique({where:{id:a.volunteerSignerId}})
    if(!user?.emailVerified || user.role!=="DONOR" || user.email.toLowerCase()!==v.email) throw new Error("Cont invalid.")
    const now=new Date()
    await prisma.$transaction(async tx=>{
        const evidence=await tx.volunteerAgreement.updateMany({where:{volunteerId:id,legalConfirmedAt:null,mode:"REAL"},data:{legalPdf:bytes,legalAdminId:admin.id,legalConfirmedAt:now}})
        if(!evidence.count) throw new Error("Dosarul a fost deja validat.")
        const updated=await tx.volunteer.updateMany({where:{id,status:"INVITED",userId:null,updatedAt:v.updatedAt},data:{userId:user.id,status:"ACTIVE",signedConfirmedAt:now,contractDate:todayRomania(),startDate:v.startDate!<todayRomania()?todayRomania():v.startDate}})
        if(!updated.count) throw new Error("Dosarul a fost modificat.")
    })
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
    await prisma.$transaction(async tx=>{
        const result = await tx.volunteerOutreach.updateMany({
            where: { id, volunteerId: v.id },
            data: { contactStatus: status, notes: textField(form, "notes", 500, false) || null },
        })
        if (!result.count) throw new Error("Contact indisponibil.")
        await tx.volunteerInstitutionReview.deleteMany({where:{outreachId:id}})
    })
    refresh()
}

export async function submitVolunteerLetter(outreachId: string, form: FormData) {
    const v = await requireActiveVolunteer()
    const outreach = await prisma.volunteerOutreach.findFirst({ where: { id: outreachId, volunteerId: v.id, contactStatus: "CONFIRMED", OR:[{review:null},{review:{status:"APPROVED"}}] } })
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
    if (!await prisma.volunteerOutreach.findFirst({where:{id:outreachId,volunteerId:v.id,contactStatus:"CONFIRMED",OR:[{review:null},{review:{status:"APPROVED"}}]}})) throw new Error("Dosarul nu mai este disponibil.")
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

export async function approveTestLetter(id:string,form:FormData) {
    const admin=await requireVolunteerAdmin()
    affirmation(form,"verified")
    const updated=await prisma.volunteerLetterIntake.updateMany({where:{id,status:"PENDING",outreach:{contactStatus:"CONFIRMED",review:{status:"APPROVED"},volunteer:{agreement:{mode:"TEST"}}}},data:{status:"APPROVED",reviewedById:admin.id,reviewedAt:new Date()}})
    if(!updated.count) throw new Error("Scrisoare de test indisponibilă.")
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

export async function reviewOutreach(id: string, form: FormData) {
    const admin = await requireVolunteerAdmin()
    const status = textField(form,"status",20)
    if (!["APPROVED","REJECTED"].includes(status)) throw new Error("Decizie invalidă.")
    const outreach = await prisma.volunteerOutreach.findUniqueOrThrow({where:{id}})
    if (status==="APPROVED") {
        affirmation(form,"verified")
        if (outreach.contactStatus!=="CONFIRMED") throw new Error("Contactul nu este confirmat.")
    }
    const note = textField(form,"note",500,status==="REJECTED")
    await prisma.volunteerInstitutionReview.upsert({where:{outreachId:id},create:{outreachId:id,status,note,reviewedById:admin.id,reviewedAt:new Date()},update:{status,note,reviewedById:admin.id,reviewedAt:new Date()}})
    refresh()
}

export async function verifyOutreachInstitution(outreachId: string, form: FormData) {
    await requireVolunteerAdmin()
    affirmation(form, "verified")
    const outreach = await prisma.volunteerOutreach.findUniqueOrThrow({ where: { id: outreachId },include:{review:true,volunteer:{include:{agreement:{select:{mode:true}}}}} })
    if (outreach.volunteer.agreement?.mode==="TEST") throw new Error("Test: nu se creează instituții reale.")
    if (outreach.review?.status!== "APPROVED") throw new Error("Aprobă întâi dosarul instituției.")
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
    if (!institution.verified || institution.disabledAt || !institution.contactEmail) throw new Error("Instituția nu este verificată.")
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
    const intake = await prisma.volunteerLetterIntake.findUniqueOrThrow({ where: { id }, include: { outreach: {include:{review:true,volunteer:{include:{agreement:{select:{mode:true}}}}}} } })
    if (intake.outreach.volunteer.agreement?.mode==="TEST") throw new Error("Test: importul public este blocat.")
    if (intake.outreach.review?.status!=="APPROVED" || intake.outreach.contactStatus!=="CONFIRMED") throw new Error("Dosarul instituției necesită aprobare.")
    const institution = await prisma.institution.findUnique({ where: { id: institutionId } })
    if (!institution?.verified || institution.disabledAt || !institution.cui || institution.cui.replace(/^RO\s*/i, "").replace(/\s/g, "") !== intake.outreach.cui) {
        throw new Error("Instituția trebuie verificată și să aibă CUI-ul confirmat în dosar.")
    }
    const wishes = intake.wishList.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean)
    if (!wishes.length || wishes.length > 5 || wishes.some(x => x.length > 100)) throw new Error("Sunt permise 1-5 obiecte (maxim 100 caractere per obiect).")
    const scrisoareId = randomUUID()
    await prisma.$transaction(async tx => {
        if (!(await tx.institution.findFirst({ where: { id: institutionId, disabledAt: null, verified: true }, select: { id: true } }))) {
            throw new Error("Instituția nu mai este disponibilă.")
        }
        const approved = await tx.volunteerOutreach.findFirst({where:{id:intake.outreachId,contactStatus:"CONFIRMED",review:{status:"APPROVED"}}})
        if (!approved) throw new Error("Dosarul instituției necesită aprobare.")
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
    const v = await prisma.volunteer.findUniqueOrThrow({ where: { id }, include: { workLogs: true, agreement:{select:{mode:true}} } })
    if (v.agreement?.mode==="TEST") throw new Error("Certificatul oficial nu este emis în modul TEST.")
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
