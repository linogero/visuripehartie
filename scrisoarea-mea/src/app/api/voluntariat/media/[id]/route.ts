import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { isVolunteerActive } from "@/lib/volunteer-access"
import { canReadVolunteerMedia } from "@/lib/volunteer-rules"
import { LetterModeration } from "@/lib/letter-moderation"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{id:string}> }) {
    const {id} = await params
    const intake = await prisma.volunteerLetterIntake.findUnique({ where: {id}, select: {
        status:true, scrisoareId:true, outreach:{select:{volunteer:{select:{userId:true,email:true,status:true,signedConfirmedAt:true,startDate:true,endDate:true}}}}
    } })
    if (!intake || intake.status==="REJECTED") return new Response(null,{status:404})
    const letter = intake.scrisoareId ? await prisma.scrisoare.findUnique({where:{id:intake.scrisoareId},select:{
        originalImgUrl:true, moderationStatus:true, institutionId:true, institution:{select:{verified:true, disabledAt:true}}
    }}) : null
    if (letter?.institution.disabledAt && (await getSession())?.role !== "ADMIN") return new Response(null,{status:404})
    const linked = letter?.originalImgUrl === "/api/voluntariat/media/" + id
    const publicApproved = intake.status === "IMPORTED" && linked && letter?.institution.verified &&
        [LetterModeration.APPROVED, LetterModeration.FULFILLED, LetterModeration.EXTERNALLY_FULFILLED].some(s=>s===letter.moderationStatus)
    if (!publicApproved) {
        const session = await getSession()
        const v = intake.outreach.volunteer
        const admin = session?.role==="ADMIN" && session.emailVerified
        const own = session?.emailVerified && session.id===v.userId && session.email.toLowerCase()===v.email && isVolunteerActive(v)
        const partner = session?.emailVerified && session.role==="PARTNER" && linked && letter?.institution.verified && session.institutionId===letter.institutionId
        if (!canReadVolunteerMedia({ publicApproved: false, admin: Boolean(admin), ownsActiveIntake: Boolean(own), verifiedLinkedPartner: Boolean(partner) })) return new Response(null,{status:404})
    }
    const media = await prisma.volunteerLetterIntake.findUnique({where:{id},select:{image:true}})
    if (!media?.image.length) return new Response(null,{status:404})
    return new Response(new Uint8Array(media.image),{headers:{
        "Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"
    }})
}
