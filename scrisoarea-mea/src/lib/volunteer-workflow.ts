type WorkflowVolunteer = {
    status: string
    endDate?: string | null
    agreement: { mode: string; volunteerSignedAt: Date | null; legalConfirmedAt: Date | null } | null
    invitation: { status: string } | null
}

type WorkflowState = {
    status: string
    next: string
    button: string
    tab: "contract" | "activitate" | "documente"
    tone: "ready" | "warning" | "neutral"
}

export function volunteerWorkflow(v: WorkflowVolunteer, today: string): WorkflowState {
    if (v.status === "COMPLETED") return { status: "Încheiat", next: "Consultă documentele", button: "Deschide dosarul", tab: "documente", tone: "neutral" }
    if (v.status === "SUSPENDED") return { status: "Suspendat", next: "Accesul la activitate este oprit", button: "Deschide dosarul", tab: "contract", tone: "neutral" }
    if (v.status === "ACTIVE") {
        if (v.endDate && v.endDate < today) return { status: "Perioadă încheiată", next: "Încheie dosarul după verificarea activității", button: "Deschide dosarul", tab: "documente", tone: "neutral" }
        return { status: "Activ", next: "Vezi scrisorile, instituțiile și pontajul", button: "Vezi activitatea", tab: "activitate", tone: "ready" }
    }
    if (!v.agreement) return { status: "Invitație veche", next: "Completează oferta și trimite invitația", button: "Pregătește invitația", tab: "contract", tone: "warning" }
    if (v.endDate && v.endDate < today) return { status: "Invitație expirată", next: "Perioada din contract a trecut", button: "Deschide dosarul", tab: "contract", tone: "warning" }
    if (v.agreement.mode === "REAL" && v.agreement.volunteerSignedAt && !v.agreement.legalConfirmedAt) {
        return { status: "De validat", next: "Încarcă exemplarul semnat și activează", button: "Validează contractul", tab: "contract", tone: "warning" }
    }
    if (v.invitation?.status === "FAILED") return { status: "Email netrimis", next: "Oferta este salvată. Retrimite emailul.", button: "Deschide invitația", tab: "contract", tone: "warning" }
    if (v.invitation?.status === "SENDING") return { status: "Trimitere în curs", next: "Verifică starea înainte de a retrimite", button: "Deschide invitația", tab: "contract", tone: "neutral" }
    if (v.invitation?.status !== "SENT") return { status: "Invitație netrimisă", next: "Trimite emailul din dosar", button: "Deschide invitația", tab: "contract", tone: "warning" }
    return { status: "Invitat", next: "Așteaptă înregistrarea voluntarului", button: "Deschide dosarul", tab: "contract", tone: "neutral" }
}

export const volunteerBadge = {
    ready: "bg-emerald-50 text-emerald-800",
    warning: "bg-amber-50 text-amber-900",
    neutral: "bg-slate-100 text-slate-700",
}
