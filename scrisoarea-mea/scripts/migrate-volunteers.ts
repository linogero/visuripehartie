import { readFileSync } from "node:fs"
import { createClient } from "@libsql/client"

async function main() {
    // Explicit environment; never auto-load or silently use a production DB.
    const url = process.env.TURSO_DATABASE_URL
    if (!url) throw new Error("Setează explicit TURSO_DATABASE_URL către baza aleasă.")
    if (!url.startsWith("file:") && process.env.VOLUNTEER_MIGRATION_CONFIRM !== "YES") {
        throw new Error("Pentru Turso, verifică destinația, fă backup și setează VOLUNTEER_MIGRATION_CONFIRM=YES.")
    }
    const client = createClient({url,authToken:process.env.TURSO_AUTH_TOKEN})
    try {
        await client.executeMultiple(readFileSync("prisma/migrations-manual/volunteer-outreach.sql","utf8"))
        console.log("Volunteer schema applied (additive, idempotent).")
    } finally { client.close() }
}
main().catch(e=>{ console.error("Migration failed:",e instanceof Error ? e.message : "unknown failure");process.exitCode=1 })
