"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"

export function AdminLogoutButton() {
    const [pending, setPending] = useState(false)

    async function handleLogout() {
        if (pending) return
        setPending(true)
        try {
            await authClient.signOut()
        } catch (error) {
            console.error("Admin signOut failed", error)
        } finally {
            window.location.assign("/")
        }
    }

    return (
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={handleLogout}>
            {pending ? "Se deconectează..." : "Deconectare"}
        </Button>
    )
}
