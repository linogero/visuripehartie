import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { makeVolunteerCertificate, makeVolunteerContract, makeSignedVolunteerAgreement } from "@/lib/pdf/volunteer-documents"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
    const session=await getSession()
    if(!session?.emailVerified) return new Response(null,{status:404})
    const {id}=await params
    const volunteer=await prisma.volunteer.findUnique({where:{id},include:{certificate:true,agreement:true}})
    if(!volunteer || (session.role!=="ADMIN" && volunteer.email!==session.email.toLowerCase())) return new Response(null,{status:404})
    const kind=new URL(request.url).searchParams.get("kind")
    if(kind!=="contract" && kind!=="certificate") return new Response(null,{status:404})
    if(!volunteer.contractNumber) return new Response(null,{status:404})
    if(session.role!=="ADMIN" && volunteer.userId!==session.id && !(kind==="contract" && volunteer.status==="INVITED" && session.role==="DONOR" && volunteer.agreement && (!volunteer.agreement.volunteerSignerId || volunteer.agreement.volunteerSignerId===session.id))) return new Response(null,{status:404})
    const cert=volunteer.certificate
    if(kind==="certificate" && (!cert || cert.revokedAt)) return new Response(null,{status:404})
    const bytes=kind==="certificate" && cert ? await makeVolunteerCertificate(volunteer,cert) : volunteer.agreement?.legalPdf && volunteer.agreement.legalConfirmedAt ? volunteer.agreement.legalPdf : volunteer.agreement ? await makeSignedVolunteerAgreement(volunteer.agreement) : await makeVolunteerContract(volunteer)
    return new Response(new Uint8Array(bytes),{headers:{
        "Content-Type":"application/pdf","Content-Disposition":`attachment; filename="${kind==="certificate"?"certificat-si-raport":"contract-si-anexe"}.pdf"`,
        "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"
    }})
}
