"use client"

import {useState} from "react"
import {VolunteerForm} from "./form"
import {Confirm,Field,button} from "./fields"
import {agreementDocument, HOST_SIGNER, type AgreementTerms} from "@/lib/volunteer-agreement"
import {inviteVolunteer} from "@/app/actions/volunteer-actions"

type Defaults = Omit<AgreementTerms,"contractNumber">
export function VolunteerInviteForm({defaults, existingVolunteerId}:{defaults:Defaults;existingVolunteerId?:string}) {
    const [terms,setTerms] = useState(defaults)
    const [testMode, setTestMode] = useState(false)
    return <div onChange={event=>{
        const target = event.target as HTMLInputElement
        if (Object.hasOwn(defaults, target.name)) setTerms(previous=>({...previous,[target.name]:target.value}))
    }} onInvalid={event=>{
        if (event.target instanceof HTMLElement) {
            const group = event.target.closest("details")
            if (group) group.open = true
        }
    }}>
        <VolunteerForm action={inviteVolunteer}>
            {existingVolunteerId && <input type="hidden" name="existingVolunteerId" value={existingVolunteerId}/>}
            <h2 className="font-semibold">1. Datele voluntarului</h2>
            <div className="grid gap-3 sm:grid-cols-2">
                <Field name="name" label="Nume complet" value={defaults.name} maxLength={150}/>
                {existingVolunteerId ? <div className="text-sm space-y-1">
                    <p className="font-medium">Emailul invitației existente</p><p className="rounded border bg-slate-50 px-3 py-2 break-words">{defaults.email}</p>
                    <input type="hidden" name="email" value={defaults.email}/>
                </div> : <Field name="email" label="Email" type="email" value={defaults.email} maxLength={254}/>}
                <Field name="startDate" label="Data de început" type="date" value={defaults.startDate}/>
                <Field name="endDate" label="Data de final" type="date" value={defaults.endDate}/>
                <div className="sm:col-span-2"><Field name="schedule" label="Program convenit" value={defaults.schedule} maxLength={200} placeholder="Ex. maximum 2 h/zi, program flexibil"/></div>
                {!defaults.hostAddress && <div className="sm:col-span-2">
                    <Field name="hostAddress" label="Sediul legal al asociației" value={defaults.hostAddress} maxLength={250}/>
                    <p className="text-xs text-slate-600 mt-1">Necesar în contract. Completează sediul real; îl putem precompleta la următoarea invitație reală pentru aceeași asociație.</p>
                </div>}
            </div>
            <details className="rounded-lg border p-3">
                <summary className="cursor-pointer font-semibold text-sm">Datele asociației, coordonator și mod TEST</summary>
                <div className="grid gap-3 pt-3 sm:grid-cols-2">
                    <Field name="coordinator" label="Coordonator desemnat" value={defaults.coordinator} maxLength={150}/>
                    <Field name="coordinatorContact" label="Contact coordonator" value={defaults.coordinatorContact} maxLength={200}/>
                    <Field name="hostName" label="Denumire legală" value={defaults.hostName} maxLength={180}/>
                    <Field name="hostCui" label="CUI" value={defaults.hostCui} maxLength={30}/>
                    {defaults.hostAddress && <div className="sm:col-span-2"><Field name="hostAddress" label="Sediul legal al asociației" value={defaults.hostAddress} maxLength={250}/></div>}
                    <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="testMode" className="mt-1" checked={testMode} onChange={event=>setTestMode(event.target.checked)}/> <span><b>Mod TEST</b>: numai date fictive, fără contract valabil și fără publicare.</span></label>
                </div>
            </details>
            {testMode && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Trimiți o invitație pentru portalul de test. Folosește numai date fictive și o adresă pe care o controlezi.</p>}
            <h2 className="font-semibold">2. Verifică și trimite</h2>
            <details className="rounded-lg border p-3">
                <summary className="cursor-pointer font-semibold text-sm">Citește proiectul de contract și anexele</summary>
                <div className="mt-3 max-h-96 overflow-auto text-sm whitespace-pre-wrap leading-relaxed" tabIndex={0}>{agreementDocument({...terms,contractNumber:"(alocat automat)"})}</div>
            </details>
            <input type="hidden" name="hostSigner" value={HOST_SIGNER}/>
            <Confirm name="hostSigned">Sunt {HOST_SIGNER}, reprezentant autorizat. Am verificat datele și aprob proiectul și anexele.</Confirm>
            <p className="text-xs text-slate-600">Emailul se trimite acum. Accesul real rămâne blocat până la validarea contractului semnat.</p>
            <button className={button}>{testMode ? "Trimite invitația de test" : "Trimite invitația"}</button>
        </VolunteerForm>
    </div>
}
