"use client"

import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"
import { LegalLink } from "@/components/legal/legal-dialog"

export function CookieBanner() {
    const [visible, setVisible] = useState(false)

    useEffect(() => {
        const consent = localStorage.getItem("cookie_consent")
        if (!consent) {
            setVisible(true)
        }
    }, [])

    function acceptAll() {
        localStorage.setItem("cookie_consent", "all")
        setVisible(false)
        // Here we would ideally trigger GTM or Analytics consent update
    }

    function acceptMinimal() {
        localStorage.setItem("cookie_consent", "minimal")
        setVisible(false)
    }

    if (!visible) return null

    return (
        <div className="fixed inset-x-0 bottom-0 z-50 max-h-[70dvh] w-full overflow-y-auto border-t border-slate-200 bg-[var(--pastel-lavender)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom duration-500 md:p-6">
            <div className="container mx-auto flex min-w-0 flex-col items-stretch justify-between gap-3 md:flex-row md:items-center md:gap-6">
                <div className="min-w-0 text-sm text-slate-700 md:max-w-2xl">
                    <p className="font-bold text-slate-900 mb-1">Politica de Cookie-uri</p>
                    <p>
                        Folosim cookie-uri pentru a analiza traficul și a îmbunătăți experiența utilizatorilor.
                        Poți alege să accepți toate cookie-urile sau doar pe cele strict necesare funcționării site-ului.
                        Mai multe detalii în <LegalLink doc="cookies" className="underline hover:text-slate-900 font-medium">Politica de Cookies</LegalLink>.
                    </p>
                </div>
                <div className="grid w-full min-w-0 grid-cols-2 gap-2 md:flex md:w-auto md:shrink-0 md:gap-3">
                    <Button variant="outline" size="sm" onClick={acceptMinimal} className="min-h-11 min-w-0 whitespace-normal border-slate-400 px-2 text-slate-700 hover:bg-slate-100 md:px-3">
                        Doar Necesare
                    </Button>
                    <Button size="sm" onClick={acceptAll} className="min-h-11 min-w-0 whitespace-normal border-none bg-emerald-700 px-2 text-white hover:bg-emerald-800 md:px-3">
                        Acceptă Tot
                    </Button>
                </div>
            </div>
        </div>
    )
}
