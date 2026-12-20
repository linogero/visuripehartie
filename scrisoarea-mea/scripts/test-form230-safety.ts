import assert from "node:assert/strict"
import sharp from "sharp"
import { PDFDocument } from "pdf-lib"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { form230Schema } from "../src/lib/validations/form230"
import { generateOfficialForm230 } from "../src/lib/pdf/form230"
import { makeForm230Receipt, verifyForm230Receipt } from "../src/lib/form230-receipt"

async function run() {
    // All identity values and signature pixels are synthetic test fixtures.
    const signature = await sharp({
        create: { width: 120, height: 40, channels: 4, background: "#ffffff00" },
    }).composite([{ input: Buffer.from('<svg width="120" height="40"><path d="M 4 32 L 26 9 L 39 28 L 69 11 L 102 29" fill="none" stroke="black" stroke-width="2"/></svg>') }]).png().toBuffer()
    const base = {
        firstName: "Test", lastName: "Exemplu", fatherInitial: "A", cnp: "1990101000018",
        email: "fixture@example.test", phone: "", street: "Exemplu", streetNumber: "10",
        bloc: "", scara: "", etaj: "", apartament: "", county: "Ilfov", city: "Localitate",
        postalCode: "", signatureBase64: `data:image/png;base64,${signature.toString("base64")}`,
        optionTwoYears: false, shareDataWithBeneficiary: false, consentTerms: true, consentPrivacy: true,
    }
    const mapped = form230Schema.parse(base)
    for (const field of ["firstName", "lastName", "cnp", "street", "streetNumber", "county", "city", "email", "signatureBase64"] as const) {
        assert.equal(form230Schema.safeParse({ ...base, [field]: " " }).success, false, field)
    }
    assert.equal(form230Schema.safeParse({ ...base, fatherInitial: "" }).success, true)
    assert.equal(form230Schema.safeParse({ ...base, fatherInitial: "AB" }).success, false)
    assert.equal(form230Schema.safeParse({ ...base, cnp: "0000000000000" }).success, false)
    assert.equal(form230Schema.safeParse({ ...base, email: "wrong" }).success, false)
    assert.equal(form230Schema.safeParse({ ...base, postalCode: "123" }).success, false)
    assert.equal(form230Schema.safeParse({ ...base, consentTerms: false }).success, false)
    assert.equal(form230Schema.safeParse({ ...base, consentPrivacy: false }).success, false)

    const now = 1_798_000_000_000
    const receipt = makeForm230Receipt("fixture-only", "fixture-key", now)
    assert.equal(verifyForm230Receipt(receipt, "fixture-key", now + 10_000), "fixture-only")
    assert.equal(verifyForm230Receipt(receipt, "another-fixture-key", now + 10_000), null)
    assert.equal(verifyForm230Receipt(undefined, "fixture-key", now), null)
    assert.equal(verifyForm230Receipt(receipt, "fixture-key", now + 1_800_000), null)
    assert.equal(verifyForm230Receipt(receipt.replace("fixture-only", "different"), "fixture-key", now), null)

    process.env.ASSOCIATION_IBAN = "RO49AAAA1B31007593840000"
    process.env.FORM_230_DEFAULT_PERCENT = "3.5"
    const pdf = await generateOfficialForm230({ ...mapped, fiscalYear: 2026 })
    assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1)
    if (process.env.FORM230_TEST_PDF) await writeFile(process.env.FORM230_TEST_PDF, pdf)
    if (process.env.FORM230_TEST_PDF_OPT_IN) {
        await writeFile(process.env.FORM230_TEST_PDF_OPT_IN, await generateOfficialForm230({
            ...mapped, fiscalYear: 2026, shareDataWithBeneficiary: true, optionTwoYears: true,
        }))
    }
    const blank = await sharp({ create: { width: 100, height: 50, channels: 4, background: "#ffffff00" } }).png().toBuffer()
    await assert.rejects(() => generateOfficialForm230({ ...mapped, signatureBase64: `data:image/png;base64,${blank.toString("base64")}` }), { name: "Form230SignatureError" })
    await assert.rejects(() => generateOfficialForm230({ ...mapped, signatureBase64: "data:image/png;base64,AAAA" }), { name: "Form230SignatureError" })
    process.env.ASSOCIATION_IBAN = "BAD"
    await assert.rejects(() => generateOfficialForm230(mapped), /beneficiarului/)

    const tempDir = await mkdtemp(join(tmpdir(), "vph-form230-"))
    process.env.TURSO_DATABASE_URL = `file:${join(tempDir, "fixture.db")}`
    delete process.env.TURSO_AUTH_TOKEN
    const { default: prisma } = await import("../src/lib/prisma")
    const { archiveUnfiledForm230, deleteUnfiledForm230 } = await import("../src/lib/form230-admin")
    try {
        await prisma.$executeRawUnsafe(`CREATE TABLE TaxRedirectionRequest (id TEXT PRIMARY KEY, type TEXT, status TEXT, updatedAt DATETIME)`)
        await prisma.$executeRawUnsafe(`CREATE TABLE ActionLog (id TEXT PRIMARY KEY, actorType TEXT, actorId TEXT, actionType TEXT, targetType TEXT, targetId TEXT, metadata TEXT, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP)`)
        await prisma.$executeRaw`INSERT INTO TaxRedirectionRequest VALUES ('available', 'INDIVIDUAL_230', 'SUBMITTED', CURRENT_TIMESTAMP), ('filed', 'INDIVIDUAL_230','FILED', CURRENT_TIMESTAMP), ('ready', 'INDIVIDUAL_230','READY_FOR_ANAF', CURRENT_TIMESTAMP), ('company', 'COMPANY_177','SUBMITTED', CURRENT_TIMESTAMP)`
        assert.equal(await archiveUnfiledForm230("available", "admin-fixture"), true)
        for (const id of ["available", "filed", "ready", "company", "missing"]) {
            assert.equal(await archiveUnfiledForm230(id, "admin-fixture"), false, id)
        }
        assert.deepEqual(await prisma.$queryRaw`SELECT status FROM TaxRedirectionRequest WHERE id='available'`, [{ status: "CANCELLED" }])
        assert.equal(await prisma.actionLog.count(), 1)
        assert.equal(await prisma.taxRedirectionRequest.count({ where: { status: { not: "CANCELLED" } } }), 3)
        await prisma.$executeRaw`INSERT INTO TaxRedirectionRequest VALUES ('delete-active', 'INDIVIDUAL_230', 'SUBMITTED', CURRENT_TIMESTAMP), ('legacy-archive', 'INDIVIDUAL_230', 'CANCELLED', CURRENT_TIMESTAMP)`
        for (const id of ["filed", "ready", "company", "missing", "legacy-archive"]) {
            assert.equal(await deleteUnfiledForm230(id, "admin-fixture"), false, id)
        }
        assert.equal(await deleteUnfiledForm230("delete-active", "admin-fixture"), true)
        assert.equal(await deleteUnfiledForm230("available", "admin-fixture"), true)
        assert.equal(await deleteUnfiledForm230("available", "admin-fixture"), false)
        assert.equal(await prisma.actionLog.count({ where: { actionType: "FORM230_DELETED" } }), 2)
        assert.equal(await prisma.taxRedirectionRequest.count(), 4)

    } finally { await prisma.$disconnect(); await rm(tempDir, { recursive: true, force: true }) }
    console.log("Form 230: validation, PDF, private receipt, and safe archival passed.")
}
void run().catch(error => { console.error(error); process.exitCode = 1 })
