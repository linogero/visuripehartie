import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { createClient } from "@libsql/client"

const baseline = ["user", "Institution", "Scrisoare", "Donation"]
const expected = {
    VolunteerInvitation: ["volunteerId","status","attemptedAt","sentAt","providerId"],
    VolunteerAgreement: ["volunteerId","mode","document","documentHash","hostSigner","hostSignerId","hostSignedAt","volunteerSigner","volunteerSignerId","volunteerSignedAt","identification","acceptanceHash","legalPdf","legalAdminId","legalConfirmedAt"],
    VolunteerInstitutionReview: ["outreachId","status","note","reviewedById","reviewedAt"],
    Volunteer: ["id","email","name","userId","status","identification","contractNumber","contractDate","startDate","endDate","coordinator","representative","hostName","hostCui","hostAddress","signedConfirmedAt","createdAt","updatedAt"],
    VolunteerOutreach: ["id","volunteerId","name","cui","county","city","contactName","contactEmail","contactPhone","contactStatus","notes","createdAt","updatedAt"],
    VolunteerLetterIntake: ["id","outreachId","childAlias","childAge","story","wishList","authorization","image","status","reviewNote","reviewedById","reviewedAt","scrisoareId","createdAt"],
    VolunteerWorkLog: ["id","volunteerId","day","minutes","activity","status","reviewNote","reviewedById","reviewedAt","createdAt"],
    VolunteerCertificate: ["id","volunteerId","number","code","issuedAt","minutes","report","skills","issuedById","revokedAt"],
}
const indices = [
    "Volunteer_email_key","Volunteer_userId_key","Volunteer_contractNumber_key",
    "VolunteerOutreach_volunteerId_idx","VolunteerLetterIntake_scrisoareId_key","VolunteerLetterIntake_outreachId_status_idx",
    "VolunteerWorkLog_status_idx","VolunteerWorkLog_volunteerId_day_key","VolunteerCertificate_volunteerId_key",
    "VolunteerCertificate_number_key","VolunteerCertificate_code_key",
]

async function catalogue(client) {
    const result = await client.execute("SELECT type,name FROM sqlite_master WHERE type IN ('table','index')")
    return {
        tables: new Set(result.rows.filter(row => row.type === "table").map(row => String(row.name))),
        indices: new Set(result.rows.filter(row => row.type === "index").map(row => String(row.name))),
    }
}

async function validateExisting(client, tables) {
    for (const [table, columns] of Object.entries(expected)) {
        if (!tables.has(table)) continue
        // Table names are compile-time constants; no external input in this pragma.
        const result = await client.execute(`PRAGMA table_info("${table}")`)
        const actual = new Set(result.rows.map(row => String(row.name)))
        if (columns.some(col => !actual.has(col))) throw new Error("VOLUNTEER_SCHEMA_INCOMPATIBLE")
    }
}

export async function applyVolunteerSchema(client, sql) {
    const before = await catalogue(client)
    if (baseline.some(table => !before.tables.has(table))) throw new Error("VOLUNTEER_BASELINE_MISSING")
    await validateExisting(client, before.tables)
    const statements = sql.replace(/^--.*$/gm,"").split(";").map(s=>s.trim()).filter(Boolean)
    const createdTables = new Set()
    const createdIndices = new Set()
    for (const statement of statements) {
        const match = statement.match(/^CREATE (TABLE|(?:UNIQUE )?INDEX) IF NOT EXISTS "([^"]+)"\s*\(/i)
        const indexMatch = statement.match(/^CREATE (?:UNIQUE )?INDEX IF NOT EXISTS "([^"]+)"\s+ON\s+"([^"]+)"\s*\(/i)
        if (match?.[1] === "TABLE" && Object.hasOwn(expected,match[2])) createdTables.add(match[2])
        else if (indexMatch && indices.includes(indexMatch[1]) && Object.hasOwn(expected,indexMatch[2])) createdIndices.add(indexMatch[1])
        else throw new Error("VOLUNTEER_DDL_NOT_ALLOWED")
    }
    if (createdTables.size !== Object.keys(expected).length || createdIndices.size !== indices.length) throw new Error("VOLUNTEER_DDL_INCOMPLETE")
    const ready = Object.keys(expected).every(t => before.tables.has(t)) && indices.every(i => before.indices.has(i))
    if (!ready) {
        // Transactional, additive DDL. Never update, drop or copy existing application data.
        await client.batch(statements,"write")
    }
    const after = await catalogue(client)
    if (baseline.some(t=>!after.tables.has(t)) || Object.keys(expected).some(t=>!after.tables.has(t)) || indices.some(i=>!after.indices.has(i))) throw new Error("VOLUNTEER_SCHEMA_INCOMPLETE")
    await validateExisting(client,after.tables)
    console.log(ready ? "Volunteer schema already verified." : "Volunteer schema migrated and verified.")
}

async function main() {
    // No DB writes in previews, development or local builds.
    if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") return
    if (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "main") throw new Error("VOLUNTEER_WRONG_PRODUCTION_BRANCH")
    const url = process.env.TURSO_DATABASE_URL
    if (!url || !/^libsql:\/\/|^https:\/\//.test(url) || !process.env.TURSO_AUTH_TOKEN) throw new Error("VOLUNTEER_PRODUCTION_DB_UNCONFIGURED")
    const client = createClient({url,authToken:process.env.TURSO_AUTH_TOKEN})
    try { await applyVolunteerSchema(client,readFileSync("prisma/migrations-manual/volunteer-outreach.sql","utf8")) }
    finally { client.close() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error=>{
        // Print only our non-secret validation codes, not provider error payloads.
        const code = error instanceof Error && /^VOLUNTEER_[A-Z_]+$/.test(error.message) ? error.message : "VOLUNTEER_MIGRATION_FAILED"
        console.error(code)
        process.exitCode = 1
    })
}
