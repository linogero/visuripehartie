"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { Dialog } from "radix-ui"
import { Button } from "@/components/ui/button"
import { User, Menu, X, LogOut, LayoutDashboard } from "lucide-react"
import { logout, logoutAdmin } from "@/app/actions/auth-actions"
import { authClient } from "@/lib/auth-client"
import { useAuthOverlay } from "@/components/auth/auth-overlay-provider"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/scrisori", label: "Scrisori" },
  { href: "/cum-functioneaza", label: "Cum funcționează" },
  { href: "/impact", label: "Impact" },
  { href: "/transparenta", label: "Transparență" },
  { href: "/despre", label: "Despre" },
  { href: "/contact", label: "Contact" },
]

type Role = "ADMIN" | "PARTNER" | "DONOR" | "SPONSOR"

function isCurrentPage(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function MobileMenu({ pathname, role }: { pathname: string; role: Role | null }) {
  const { open: openOverlay } = useAuthOverlay()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia("(min-width: 64rem)")
    function closeAtDesktop() {
      if (desktop.matches) setOpen(false)
    }
    desktop.addEventListener("change", closeAtDesktop)
    return () => desktop.removeEventListener("change", closeAtDesktop)
  }, [open])

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" aria-label="Deschide meniul" variant="ghost" size="icon"
          className="size-11 shrink-0 rounded-full border border-slate-200 text-slate-700 lg:hidden">
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-950/45 lg:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-[71] flex h-dvh w-full max-w-[23rem] flex-col overflow-y-auto overscroll-contain border-l border-slate-200 bg-white px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl lg:hidden"
        >
          <div className="mb-4 flex shrink-0 items-center justify-between border-b border-slate-100 pb-3">
            <Dialog.Title className="text-xl font-bold text-slate-900">Meniu</Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Închide meniul" className="size-11 rounded-full border border-slate-200">
                <X className="size-5" aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <nav aria-label="Navigare principală" className="flex flex-col gap-1">
            {NAV_LINKS.map(({ href, label }) => {
              const current = isCurrentPage(pathname, href)
              return (
                <Dialog.Close key={href} asChild>
                  <Link href={href} aria-current={current ? "page" : undefined}
                    className={cn("flex min-h-11 items-center rounded-xl px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-100",
                      current && "bg-teal-50 font-semibold text-teal-800 hover:bg-teal-50")}>
                    {label}
                  </Link>
                </Dialog.Close>
              )
            })}
          </nav>
          {!role && (
            <div className="mt-4 shrink-0 border-t border-slate-100 pt-4">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center rounded-xl px-3 py-2.5 text-left font-medium text-slate-700 hover:bg-slate-100"
                  onClick={() => openOverlay("partner")}
                >
                  Portal instituții
                </button>
              </Dialog.Close>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function HeaderNavClient({ role }: { role: Role | null }) {
  const pathname = usePathname()
  const { open: openOverlay } = useAuthOverlay()
  const accountLink = role === "ADMIN"
    ? { href: "/admin", label: "Panou administrare" }
    : role === "PARTNER"
      ? { href: "/partner", label: "Portal instituție" }
      : { href: "/profil", label: "Profilul meu" }

  async function handleLogout() {
    if (role === "PARTNER") {
      try {
        await authClient.signOut()
      } catch (error) {
        console.error("Partner signOut failed", error)
      }
      window.location.assign("/")
      return
    }
    if (role === "ADMIN") await logoutAdmin()
    else await logout()
  }

  return (
    <>
      <nav aria-label="Navigare principală" className="hidden items-center gap-1 whitespace-nowrap text-sm font-medium text-slate-600 lg:flex xl:gap-2">
        {NAV_LINKS.map(({ href, label }) => {
          const current = isCurrentPage(pathname, href)
          return (
            <Link key={href} href={href} aria-current={current ? "page" : undefined}
              className={cn("inline-flex min-h-11 items-center rounded-lg px-2.5 transition-colors hover:bg-slate-50 hover:text-teal-700",
                current && "bg-teal-50 font-semibold text-teal-800 hover:bg-teal-50")}>
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-none items-center justify-self-end gap-2">
        {role ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost"
                className="min-h-11 gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                <User className="size-4 shrink-0" aria-hidden="true" />
                Contul meu
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={7} collisionPadding={12} className="w-52">
              <DropdownMenuLabel>Contul meu</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="min-h-11">
                <Link href={accountLink.href}>
                  {role === "ADMIN" || role === "PARTNER"
                    ? <LayoutDashboard className="size-4" aria-hidden="true" />
                    : <User className="size-4" aria-hidden="true" />}
                  {accountLink.label}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 cursor-pointer text-red-600 focus:text-red-600" onSelect={handleLogout}>
                <LogOut className="size-4" aria-hidden="true" />
                Ieșire din cont
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <>
            <Button type="button" variant="ghost" className="hidden min-h-11 px-2.5 text-slate-600 hover:text-teal-700 lg:inline-flex" onClick={() => openOverlay("partner")}>
              Portal instituții
            </Button>
            <Button type="button" className="min-h-11 shrink-0 rounded-full bg-[var(--brand)] px-4 font-semibold text-[var(--brand-foreground)] hover:bg-teal-700" onClick={() => openOverlay("donor")}>
              Cont
            </Button>
          </>
        )}

        <MobileMenu key={pathname} pathname={pathname} role={role} />
      </div>
    </>
  )
}
