import type { ReactNode } from "react"

export const panel = "rounded-xl border bg-white p-5 space-y-4"
export const button = "rounded-md bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
export const field = "w-full border rounded-md bg-white px-3 py-2 text-sm"
export function Field({ name, label, type = "text", required = true, value, maxLength, placeholder }: {
    name: string; label: string; type?: string; required?: boolean; value?: string | number | null; maxLength?: number; placeholder?: string
}) {
    return <label className="block text-sm font-medium space-y-1">
        <span>{label}</span>
        <input className={field} name={name} type={type} required={required} defaultValue={value ?? undefined} maxLength={maxLength} placeholder={placeholder} />
    </label>
}
export function Area({ name, label, required = true, value, maxLength = 500 }: {
    name: string; label: string; required?: boolean; value?: string | null; maxLength?: number
}) {
    return <label className="block text-sm font-medium space-y-1"><span>{label}</span>
        <textarea className={field} name={name} rows={3} required={required} defaultValue={value ?? undefined} maxLength={maxLength} />
    </label>
}
export function Confirm({ name, children }: { name: string; children: ReactNode }) {
    return <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" name={name} required /> <span>{children}</span></label>
}
export const contactLabels: Record<string, string> = { CONTACTED: "Contactat", WAITING: "Așteptăm răspuns", CONFIRMED: "Confirmat", DECLINED: "Refuzat" }
export const statusLabels: Record<string, string> = { INVITED: "În așteptare", ACTIVE: "Activ", SUSPENDED: "Suspendat", COMPLETED: "Încheiat", PENDING: "În verificare", APPROVED: "Aprobat", REJECTED: "Respins", IMPORTED: "Trimis la moderare" }
export function duration(minutes: number) {
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
