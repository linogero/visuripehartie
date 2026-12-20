"use client"

import {useState} from "react"
import {VolunteerForm} from "./form"
import {Confirm,Field,button} from "./fields"
import {agreementDocument, HOST_SIGNER, type AgreementTerms} from "@/lib/volunteer-agreement"
import {inviteVolunteer} from "@/app/actions/volunteer-actions"

type Defaults = Omit<AgreementTerms,"contractNumber">
export function VolunteerInviteForm({defaults}:{defaults:Defaults}) {
    const [terms,setTerms] = useState(defaults)
    return <div onChange={event=>{
        const target = event.target as HTMLInputElement
        if (target.name in defaults) setTerms(previous=>({...previous,[target.name]:target.value}))
    }}>
        <VolunteerForm action={inviteVolunteer}>
            <div className="grid gap-3 sm:grid-cols-2">
                <Field name="name" label="Nume complet" value={defaults.name} maxLength={150}/>
                <Field name="email" label="Email" type="email" value={defaults.email} maxLength={254}/>
                <Field name="startDate" label="Început activitate (cel mai devreme)" type="date" value={defaults.startDate}/>
                <Field name="endDate" label="Final activitate" type="date" value={defaults.endDate}/>
                <Field name="schedule" label="Disponibilitate și program convenit" value={defaults.schedule} maxLength={200} placeholder="Ex. maximum 2 h/zi, program flexibil"/>
                <Field name="coordinator" label="Coordonator desemnat" value={defaults.coordinator} maxLength={150}/>
                <Field name="coordinatorContact" label="Contact coordonator / incidente" value={defaults.coordinatorContact} maxLength={200}/>
                <Field name="hostName" label="Denumire legală organizație" value={defaults.hostName} maxLength={180}/>
                <Field name="hostCui" label="CUI organizație" value={defaults.hostCui} maxLength={30}/>
                <Field name="hostAddress" label="Sediu legal complet" value={defaults.hostAddress} maxLength={250}/>
            </div>
            <details className="rounded-lg border p-3">
                <summary className="cursor-pointer font-semibold text-sm">Citește contractul și anexele înainte de semnare</summary>
                <div className="mt-3 max-h-96 overflow-auto text-sm whitespace-pre-wrap leading-relaxed">{agreementDocument({...terms,contractNumber:"(alocat automat la semnare)"})}</div>
            </details>
            <Field name="hostSigner" label="Numele semnatarului organizației" value={HOST_SIGNER} maxLength={150}/>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="testMode" className="mt-1"/> <span><b>Mod TEST</b>: activează automat portalul demonstrativ, fără contract valabil și fără publicarea datelor. Folosește exclusiv date fictive.</span></label>
            <Confirm name="hostSigned">Sunt Eugen Costachescu, reprezentant autorizat. Aprob conținutul ofertei și anexelor. În modul TEST simulez semnarea; în modul real documentul necesită semnături valabile.</Confirm>
            <p className="text-xs text-slate-500">Voluntarul primește automat invitația. În modul real, accesul se activează după validarea semnăturilor contractului. Numărul este alocat automat.</p>
            <button className={button}>Aprobă oferta și trimite invitația</button>
        </VolunteerForm>
    </div>
}
