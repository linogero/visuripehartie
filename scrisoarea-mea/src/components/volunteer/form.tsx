"use client"

import { useEffect, useState, type ReactNode, type FormEvent } from "react"
import { useRouter } from "next/navigation"

export function VolunteerForm({ action, children, className = "", successMessage = "Salvat.", redirectTo }: {
    action: (form: FormData) => Promise<void | {ok:boolean;message:string;nextPath?:string}>; children: ReactNode; className?: string; successMessage?: string; redirectTo?: string
}) {
    const [ready,setReady] = useState(false)
    useEffect(()=>setReady(true),[])
    const [pending, setPending] = useState(false)
    const [message, setMessage] = useState("")
    const [failed, setFailed] = useState(false)
    const router = useRouter()
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (pending) return
        const data = new FormData(event.currentTarget)
        setPending(true)
        setMessage("")
        setFailed(false)
        try {
            const result = await action(data)
            if(result) setFailed(!result.ok)
            setMessage(result?.message || successMessage)
            const destination = result?.nextPath || (result?.ok !== false ? redirectTo : undefined)
            if (destination) router.push(destination)
            router.refresh()
        } catch {
            setFailed(true)
            setMessage("Operațiunea nu a putut fi efectuată. Verifică datele și reîncarcă pagina dacă înregistrarea a fost deja modificată.")
        } finally {
            setPending(false)
        }
    }
    return <form method="post" onSubmit={submit} className={className}>
        <fieldset disabled={!ready || pending} className="space-y-3 min-w-0">
            {children}
        </fieldset>
        {pending && <p role="status" className="text-sm text-slate-500 mt-2">Se salvează…</p>}
        {message && <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-red-700 mt-2" : "text-sm text-green-700 mt-2"}>{message}</p>}
    </form>
}
