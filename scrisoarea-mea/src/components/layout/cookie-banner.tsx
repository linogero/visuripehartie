"use client"

import { Button } from "@/components/ui/button"
import { useSyncExternalStore } from "react"
import { LegalLink } from "@/components/legal/legal-dialog"

const CONSENT_KEY = "cookie_consent"
const CONSENT_EVENT = "visuri:cookie-consent"
let fallbackConsent = false

function subscribeConsent(notify: () => void) {
    window.addEventListener(CONSENT_EVENT, notify)
    window.addEventListener("storage", notify)
    return () => {
        window.removeEventListener(CONSENT_EVENT, notify)
        window.removeEventListener("storage", notify)
    }
}

function showBanner() {
    try {
        return !localStorage.getItem(CONSENT_KEY)
    } catch {
        return !fallbackConsent
    }
}

function saveConsent(value: "all" | "minimal") {
    try {
        localStorage.setItem(CONSENT_KEY, value)
    } catch {
        fallbackConsent = true
    }
    window.dispatchEvent(new Event(CONSENT_EVENT))
}

export function CookieBanner() {
    const visible = useSyncExternalStore(subscribeConsent, showBanner, () => false)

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
                    <Button variant="outline" size="sm" onClick={() => saveConsent("minimal")} className="min-h-11 min-w-0 whitespace-normal border-slate-400 px-2 text-slate-700 hover:bg-slate-100 md:px-3">
                        Doar Necesare
                    </Button>
                    <Button size="sm" onClick={() => saveConsent("all")} className="min-h-11 min-w-0 whitespace-normal border-none bg-emerald-700 px-2 text-white hover:bg-emerald-800 md:px-3">
                        Acceptă Tot
                    </Button>
                </div>
            </div>
        </div>
    )
}
