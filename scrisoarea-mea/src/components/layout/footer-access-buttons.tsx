"use client"

import { Button } from "@/components/ui/button"
import { useAuthOverlay } from "@/components/auth/auth-overlay-provider"

export function FooterAccessButtons({ showPartnerAccess }: { showPartnerAccess: boolean }) {
    const { open } = useAuthOverlay()

    return (
        <>
            <Button type="button" variant="outline" size="sm" className="h-10 px-4" onClick={() => open("admin")}>
                Acces Admin
            </Button>
            {showPartnerAccess ? (
                <Button type="button" size="sm" className="h-10 px-4 bg-slate-800 hover:bg-slate-900" onClick={() => open("partner")}>
                    Acces Parteneri
                </Button>
            ) : null}
        </>
    )
}
