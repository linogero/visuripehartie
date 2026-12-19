"use client"

import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"

export function MonthlyStopSubmit({ label }: { label: string }) {
    const { pending } = useFormStatus()
    return <Button type="submit" variant="outline" disabled={pending}>{pending ? "Se procesează…" : label}</Button>
}
