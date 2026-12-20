/**
 * Idempotent configuration for the NGO-managed individual-cases partner.
 * Looks up the account only by the exact email. Does not create users,
 * passwords, sessions, or institutions, and does not skip email verification.
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/configure-individual-cases-partner.ts
 */
import { prisma } from "../src/lib/prisma"
import {
    INDIVIDUAL_CASES_PARTNER_EMAIL,
    INDIVIDUAL_CASES_SLUG,
    planIndividualCasesConfiguration,
} from "../src/lib/individual-cases-partner"

async function main() {
    const email = INDIVIDUAL_CASES_PARTNER_EMAIL
    const user = await prisma.user.findUnique({
        where: { email },
        select: {
            id: true,
            email: true,
            role: true,
            emailVerified: true,
            institutionId: true,
        },
    })

    const institution = user?.institutionId
        ? await prisma.institution.findUnique({
              where: { id: user.institutionId },
              select: {
                  id: true,
                  name: true,
                  publicName: true,
                  slug: true,
                  verified: true,
                  profileKind: true,
                  descriptionPublic: true,
                  contactEmail: true,
                  users: { select: { id: true, email: true, role: true } },
              },
          })
        : null

    const slugOwner = await prisma.institution.findUnique({
        where: { slug: INDIVIDUAL_CASES_SLUG },
        select: { id: true },
    })

    const plan = planIndividualCasesConfiguration({
        email,
        user,
        institution,
        slugTakenByOther: Boolean(slugOwner && slugOwner.id !== institution?.id),
    })

    if (plan.status !== "apply") {
        console.log(plan.message)
        process.exitCode = plan.status === "registration_required" ? 2 : 1
        return
    }

    if (!plan.alreadyConfigured) {
        await prisma.$transaction(async (tx) => {
            if (user && user.role !== "PARTNER") {
                await tx.user.update({
                    where: { id: plan.userId },
                    data: { role: "PARTNER" },
                })
            }

            await tx.institution.update({
                where: { id: plan.institutionId },
                data: {
                    publicName: plan.data.publicName,
                    profileKind: plan.data.profileKind,
                    descriptionPublic: plan.data.descriptionPublic,
                    ...(plan.data.slug && !institution?.slug ? { slug: plan.data.slug } : {}),
                },
            })

            await tx.actionLog.create({
                data: {
                    actorType: "SYSTEM",
                    actorId: "configure-individual-cases-partner",
                    actionType: "CONFIGURE_INDIVIDUAL_CASES_PARTNER",
                    targetType: "INSTITUTION",
                    targetId: plan.institutionId,
                    metadata: JSON.stringify({
                        email,
                        publicName: plan.data.publicName,
                        profileKind: plan.data.profileKind,
                        emailVerified: plan.emailVerified,
                        institutionVerified: plan.institutionVerified,
                    }),
                },
            })
        })
    }

    console.log(
        JSON.stringify(
            {
                configured: true,
                alreadyConfigured: plan.alreadyConfigured,
                email,
                publicName: plan.data.publicName,
                emailVerified: plan.emailVerified,
                institutionVerified: plan.institutionVerified,
                approvalStillRequired: !plan.institutionVerified,
                emailVerificationStillRequired: !plan.emailVerified,
            },
            null,
            2
        )
    )
}

main()
    .catch((error) => {
        console.error(error instanceof Error ? error.message : error)
        process.exitCode = 1
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
