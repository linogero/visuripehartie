import assert from "node:assert/strict"
import { validDay, isVolunteerActive, canReadVolunteerMedia } from "../src/lib/volunteer-rules"
import { makeVolunteerContract, makeVolunteerCertificate } from "../src/lib/pdf/volunteer-documents"
import { PDFDocument } from "pdf-lib"

async function main() {
    assert.equal(validDay("2026-02-29"), false)
    assert.equal(validDay("2024-02-29"), true)
    assert.equal(validDay("2026-13-01"), false)
    const active = {status:"ACTIVE",signedConfirmedAt:new Date(),startDate:"2026-12-01",endDate:"2026-12-30"}
    assert.equal(isVolunteerActive(active,"2026-12-19"),true)
    assert.equal(isVolunteerActive({...active,status:"INVITED"},"2026-12-19"),false)
    assert.equal(isVolunteerActive({...active,status:"SUSPENDED"},"2026-12-19"),false)
    assert.equal(isVolunteerActive({...active,signedConfirmedAt:null},"2026-12-19"),false)
    assert.equal(isVolunteerActive(active,"2026-11-30"),false)
    assert.equal(isVolunteerActive(active,"2026-12-31"),false)
    let flags={publicApproved:false,admin:false,ownsActiveIntake:false,verifiedLinkedPartner:false}
    assert.equal(canReadVolunteerMedia(flags),false)
    for (const key of Object.keys(flags) as (keyof typeof flags)[]) assert.equal(canReadVolunteerMedia({...flags,[key]:true}),true)
    const v={
        name:"Voluntar Sintetic",email:"voluntar@example.test",identification:"Date test",contractNumber:"TEST-1",
        contractDate:"2026-12-01",startDate:"2026-12-01",endDate:"2026-12-30",coordinator:"Coordonator Test",
        representative:"Reprezentant Test",hostName:"Asociație Sintetică",hostCui:"1234567",hostAddress:"Sediu Test"
    }
    const contract=await makeVolunteerContract(v)
    assert((await PDFDocument.load(contract)).getPageCount()>=3)
    const cert=await makeVolunteerCertificate(v,{number:"TEST-2",code:"A".repeat(32),issuedAt:new Date("2026-12-31"),minutes:150,report:JSON.stringify([{day:"2026-12-19",minutes:150,activity:"Contact și verificare instituție."}]),skills:"Comunicare instituțională și evidență."})
    assert((await PDFDocument.load(cert)).getPageCount()>=2)
    if(process.env.VOLUNTEER_QA_PDFS) {
        const {writeFileSync,mkdirSync}=await import("node:fs")
        mkdirSync(process.env.VOLUNTEER_QA_PDFS,{recursive:true})
        writeFileSync(process.env.VOLUNTEER_QA_PDFS+"/contract.pdf",contract)
        writeFileSync(process.env.VOLUNTEER_QA_PDFS+"/certificate.pdf",cert)
    }
    console.log("Volunteer access/date/PDF/QR tests passed.")
}
main().catch(e=>{console.error(e);process.exitCode=1})
