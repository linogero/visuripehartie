"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { DonorLoginCard } from "@/app/(site)/login/login-form"

export function DonorLoginOverlay({
    open,
    onClose,
    onOpenPartner,
}: {
    open: boolean
    onClose: () => void
    onOpenPartner?: () => void
}) {
    const panelRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") onClose()
        }
        window.addEventListener("keydown", onKeyDown)
        return () => window.removeEventListener("keydown", onKeyDown)
    }, [open, onClose])

    useEffect(() => {
        if (!open) return
        panelRef.current?.querySelector<HTMLElement>("button[aria-label='Închide']")?.focus()
    }, [open])

    if (!open || typeof document === "undefined") return null

    return createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="donor-login-title">
            <button
                type="button"
                aria-label="Închide autentificarea"
                className="absolute inset-0 bg-slate-900/50"
                onClick={onClose}
            />
            <div ref={panelRef} className="relative z-10 w-full max-w-md">
                <DonorLoginCard onClose={onClose} onOpenPartner={onOpenPartner} />
            </div>
        </div>,
        document.body
    )
}
