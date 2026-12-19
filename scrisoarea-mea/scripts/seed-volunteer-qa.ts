import { hashPassword } from "better-auth/crypto"
import prisma from "../src/lib/prisma"
import { randomUUID } from "node:crypto"

async function main() {
    if (!process.env.TURSO_DATABASE_URL?.startsWith("file:/tmp/volunteer-qa-")) throw new Error("QA database only.")
    for (const [email,role] of [["admin@example.test","ADMIN"],["volunteer-a@example.test","DONOR"],["volunteer-b@example.test","DONOR"],["outsider@example.test","DONOR"]] as const) {
        const user=await prisma.user.upsert({where:{email},create:{email,emailVerified:true,role,name:email},update:{role,emailVerified:true}})
        const existing=await prisma.account.findFirst({where:{userId:user.id,providerId:"credential"}})
        if (!existing) await prisma.account.create({data:{id:randomUUID(),userId:user.id,accountId:user.id,providerId:"credential",password:await hashPassword("QA-only-password-123!")}})
    }
    await prisma.$disconnect()
    console.log("QA synthetic users ready.")
}
main().catch(e=>{console.error(e);process.exitCode=1})
