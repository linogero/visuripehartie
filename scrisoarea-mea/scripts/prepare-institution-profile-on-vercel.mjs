import { pathToFileURL } from "node:url"
import { createClient } from "@libsql/client"

async function hasProfileKind(client) {
    const result = await client.execute(`PRAGMA table_info("Institution")`)
    return result.rows.some((row) => String(row.name) === "profileKind")
}

export async function applyInstitutionProfileKind(client) {
    if (await hasProfileKind(client)) {
        console.log("Institution profileKind already present.")
        return
    }
    await client.execute(
        `ALTER TABLE "Institution" ADD COLUMN "profileKind" TEXT NOT NULL DEFAULT 'STANDARD'`
    )
    if (!(await hasProfileKind(client))) throw new Error("PROFILE_KIND_MIGRATION_FAILED")
    console.log("Institution profileKind migrated.")
}

export async function applyInstitutionLifecycle(client) {
    const hasColumn = async () => (await client.execute(`PRAGMA table_info("Institution")`)).rows
        .some(row => String(row.name) === "disabledAt")
    if (!(await hasColumn())) {
        try {
            await client.execute(`ALTER TABLE "Institution" ADD COLUMN "disabledAt" DATETIME`)
        } catch (error) {
            if (!(await hasColumn())) throw error
        }
    }
    if (!(await hasColumn())) throw new Error("PROFILE_KIND_LIFECYCLE_MIGRATION_FAILED")
}

async function main() {
    if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") return
    if (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "main") {
        throw new Error("PROFILE_KIND_WRONG_PRODUCTION_BRANCH")
    }
    const url = process.env.TURSO_DATABASE_URL
    if (!url || !/^libsql:\/\/|^https:\/\//.test(url) || !process.env.TURSO_AUTH_TOKEN) {
        throw new Error("PROFILE_KIND_PRODUCTION_DB_UNCONFIGURED")
    }
    const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
    try {
        await applyInstitutionProfileKind(client)
        await applyInstitutionLifecycle(client)
    } finally {
        client.close()
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        const code =
            error instanceof Error && /^PROFILE_KIND_[A-Z_]+$/.test(error.message)
                ? error.message
                : "PROFILE_KIND_MIGRATION_FAILED"
        console.error(code)
        process.exitCode = 1
    })
}
