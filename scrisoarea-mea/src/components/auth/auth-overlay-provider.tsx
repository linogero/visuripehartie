"use client"

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { AdminLoginOverlay } from "@/components/auth/admin-login-overlay"
import { DonorLoginOverlay } from "@/components/auth/donor-login-overlay"
import { PartnerPortalOverlay } from "@/components/partner/partner-portal-overlay"

export type AuthOverlay = "donor" | "partner" | "admin"

const AuthOverlayContext = createContext<{ open: (kind: AuthOverlay) => void } | null>(null)

export function useAuthOverlay() {
    const value = useContext(AuthOverlayContext)
    if (!value) throw new Error("useAuthOverlay must be used inside AuthOverlayProvider")
    return value
}

export function AuthOverlayProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const [overlay, setOverlay] = useState<AuthOverlay | null>(null)
    const open = useCallback((kind: AuthOverlay) => setOverlay(kind), [])

    useEffect(() => {
        setOverlay(null)
    }, [pathname])

    useEffect(() => {
        if (!overlay) return
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => {
            document.body.style.overflow = previousOverflow
        }
    }, [overlay])

    return (
        <AuthOverlayContext.Provider value={{ open }}>
            {children}
            <PartnerPortalOverlay
                open={overlay === "partner"}
                onClose={() => setOverlay(null)}
                onOpenDonor={() => setOverlay("donor")}
            />
            <DonorLoginOverlay
                open={overlay === "donor"}
                onClose={() => setOverlay(null)}
                onOpenPartner={() => setOverlay("partner")}
            />
            <AdminLoginOverlay open={overlay === "admin"} onClose={() => setOverlay(null)} />
        </AuthOverlayContext.Provider>
    )
}
