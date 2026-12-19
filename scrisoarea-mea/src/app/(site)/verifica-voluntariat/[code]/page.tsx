import prisma from "@/lib/prisma"
export const dynamic = "force-dynamic"
export const metadata = { title:"Verificare certificat de voluntariat", robots:{index:false,follow:false} }
export default async function VerifyVolunteerCertificate({params}:{params:Promise<{code:string}>}) {
    const {code}=await params
    const cert=/^[A-Za-z0-9_-]{32}$/.test(code) ? await prisma.volunteerCertificate.findUnique({where:{code},select:{number:true,issuedAt:true,revokedAt:true}}) : null
    return <main className="max-w-xl mx-auto py-16 px-6 space-y-4">
        <h1 className="text-2xl font-bold">Verificare certificat de voluntariat</h1>
        {cert && !cert.revokedAt ? <div className="rounded-lg border border-green-200 bg-green-50 p-5 space-y-2">
            <p className="font-semibold text-green-900">Certificat înregistrat</p><p>Număr: {cert.number}</p><p>Data: {cert.issuedAt.toLocaleDateString("ro-RO",{timeZone:"Europe/Bucharest"})}</p>
            <p className="text-sm">Această verificare confirmă existența în registru. Verifică separat semnăturile documentului; nu confirmă identitatea titularului.</p>
        </div>:<p>Codul nu corespunde unui certificat activ.</p>}
    </main>
}
