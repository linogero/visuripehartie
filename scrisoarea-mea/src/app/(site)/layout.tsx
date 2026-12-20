import { SiteHeader, SiteFooter } from "@/components/layout/site-chrome"
import { CookieBanner } from "@/components/layout/cookie-banner"
import { AuthOverlayProvider } from "@/components/auth/auth-overlay-provider"

export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <AuthOverlayProvider>
            <div className="flex min-h-screen flex-col font-sans">
                <SiteHeader />
                <div className="flex-1">{children}</div>
                <SiteFooter />
                <CookieBanner />
            </div>
        </AuthOverlayProvider>
    )
}

