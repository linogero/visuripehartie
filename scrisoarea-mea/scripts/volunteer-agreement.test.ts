import assert from "node:assert/strict"
import {agreementDocument,normalizeSigner} from "../src/lib/volunteer-agreement"
import {hashDocument,acceptanceEvidence} from "../src/lib/volunteer-agreement-evidence"
import {makeSignedVolunteerAgreement} from "../src/lib/pdf/volunteer-documents"
import {PDFDocument} from "pdf-lib"

async function main(){
    const terms={name:"Voluntar Sintetic",email:"voluntar@example.test",contractNumber:"QA-1",startDate:"2026-12-20",endDate:"2026-12-24",coordinator:"Coordonator QA",hostName:"Asociație Sintetică",hostCui:"1234567",hostAddress:"Sediu sintetic QA",schedule:"2 h/zi remote",coordinatorContact:"qa@example.test"}
    const document=agreementDocument(terms)
    assert(document.includes("ANEXA 1")&&document.includes("ANEXA 2")&&document.includes(terms.email))
    const hash=hashDocument(document)
    assert.equal(hash.length,64)
    assert.notEqual(hash,hashDocument(agreementDocument({...terms,endDate:"2026-12-25"})))
    assert.equal(normalizeSigner("  Voluntar   Sintetic  "),normalizeSigner("voluntar sintetic"))
    const signedAt=new Date("2026-12-20T12:00:00Z")
    const evidence=acceptanceEvidence(hash,terms.name,"user-qa",signedAt,"Domiciliu QA")
    assert.notEqual(evidence,acceptanceEvidence(hash,terms.name,"user-qa",signedAt,"Alt domiciliu QA"))
    const agreement={document,documentHash:hash,hostSigner:"Eugen Costachescu",hostSignedAt:signedAt,hostSignerId:"admin-qa",volunteerSigner:terms.name,volunteerSignerId:"user-qa",volunteerSignedAt:signedAt,identification:"Domiciliu QA",acceptanceHash:evidence}
    const signed=await makeSignedVolunteerAgreement(agreement)
    assert((await PDFDocument.load(signed)).getPageCount()>=2)
    const offer=await makeSignedVolunteerAgreement({...agreement,volunteerSigner:null,volunteerSignerId:null,volunteerSignedAt:null,identification:null,acceptanceHash:null})
    assert((await PDFDocument.load(offer)).getPageCount()>=2)
    console.log("PASS agreement snapshot, SHA-256, acceptance evidence and signed/unsigned PDF")
}
main().catch(e=>{console.error(e);process.exitCode=1})
