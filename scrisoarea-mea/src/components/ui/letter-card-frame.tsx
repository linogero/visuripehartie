"use client"

import type { ReactNode } from "react"

export function LetterCardFrame({
    className,
    children,
}: {
    className?: string
    children: ReactNode
}) {
    return (
        <article
            className={className}
            onMouseEnter={(event) => {
                const video = event.currentTarget.querySelector("video")
                if (video) void video.play()
            }}
            onMouseLeave={(event) => {
                const video = event.currentTarget.querySelector("video")
                if (!video) return
                video.pause()
                video.currentTime = 0
            }}
        >
            {children}
        </article>
    )
}
