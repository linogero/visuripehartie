"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

const LENS_WIDTH = 440
const LENS_HEIGHT = 200
const ZOOM = 2
const MAGNIFIER_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><circle cx='13' cy='13' r='7.5' fill='white' stroke='black' stroke-width='2'/><path d='M18.5 18.5 L27 27' stroke='black' stroke-width='2.5' stroke-linecap='round'/></svg>`
)}") 13 13, zoom-in`

function containedBox(frameWidth: number, frameHeight: number, naturalWidth: number, naturalHeight: number) {
    const scale = Math.min(frameWidth / naturalWidth, frameHeight / naturalHeight)
    const width = naturalWidth * scale
    const height = naturalHeight * scale
    return {
        left: (frameWidth - width) / 2,
        top: (frameHeight - height) / 2,
        width,
        height,
    }
}

export function LetterPhotoZoom({ src, alt }: { src: string; alt: string }) {
    const [open, setOpen] = useState(false)
    const frameRef = useRef<HTMLDivElement>(null)
    const imgRef = useRef<HTMLImageElement>(null)
    const loupeRef = useRef<HTMLDivElement>(null)
    const closeRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!open) return
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setOpen(false)
        }
        window.addEventListener("keydown", onKeyDown)
        closeRef.current?.focus()
        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener("keydown", onKeyDown)
        }
    }, [open])

    function hideLoupe() {
        const loupe = loupeRef.current
        const frame = frameRef.current
        if (loupe) loupe.style.opacity = "0"
        if (frame) frame.style.cursor = MAGNIFIER_CURSOR
    }

    function moveLoupe(event: React.PointerEvent<HTMLDivElement>) {
        const frame = frameRef.current
        const image = imgRef.current
        const loupe = loupeRef.current
        if (!frame || !image || !loupe || !image.naturalWidth) {
            hideLoupe()
            return
        }
        const rect = frame.getBoundingClientRect()
        const box = containedBox(rect.width, rect.height, image.naturalWidth, image.naturalHeight)
        const x = event.clientX - rect.left - box.left
        const y = event.clientY - rect.top - box.top
        if (x < 0 || y < 0 || x > box.width || y > box.height) {
            hideLoupe()
            return
        }
        const offsetY = event.pointerType === "touch" ? -(LENS_HEIGHT / 2 + 28) : 0
        loupe.style.opacity = "1"
        loupe.style.left = `${event.clientX}px`
        loupe.style.top = `${event.clientY + offsetY}px`
        loupe.style.backgroundSize = `${box.width * ZOOM}px ${box.height * ZOOM}px`
        loupe.style.backgroundPosition = `${-(x * ZOOM - LENS_WIDTH / 2)}px ${-(y * ZOOM - LENS_HEIGHT / 2)}px`
        frame.style.cursor = "none"
    }

    return (
        <>
            <div
                role="button"
                tabIndex={0}
                onClick={() => setOpen(true)}
                onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return
                    event.preventDefault()
                    setOpen(true)
                }}
                aria-label="Mărește scrisoarea"
                className="aspect-[4/3] relative w-full bg-slate-100 overflow-hidden flex items-center justify-center cursor-zoom-in"
            >
                <div
                    className="absolute inset-0 bg-cover bg-center blur-2xl opacity-60 scale-110"
                    style={{ backgroundImage: `url(${src})` }}
                />
                <img
                    src={src}
                    alt={alt}
                    className="relative w-full h-full object-contain z-10 drop-shadow-xl"
                />
            </div>
            {open && typeof document !== "undefined"
                ? createPortal(
                      <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-label={alt}>
                          <button
                              type="button"
                              aria-label="Închide"
                              className="absolute inset-0 bg-slate-950/85"
                              onClick={() => setOpen(false)}
                          />
                          <button
                              ref={closeRef}
                              type="button"
                              aria-label="Închide"
                              className="absolute right-4 top-4 z-30 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white text-slate-900 shadow-lg hover:bg-slate-100"
                              onClick={() => setOpen(false)}
                          >
                              <X className="h-5 w-5" />
                          </button>
                          <p className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-sm text-white">
                              Mișcă lupa peste scrisoare ca să citești textul.
                          </p>
                          <div
                              ref={frameRef}
                              className="absolute inset-4 z-10 md:inset-8"
                              style={{ cursor: MAGNIFIER_CURSOR }}
                              onPointerMove={moveLoupe}
                              onPointerLeave={hideLoupe}
                          >
                              <img
                                  ref={imgRef}
                                  src={src}
                                  alt=""
                                  className="pointer-events-none h-full w-full select-none object-contain"
                              />
                          </div>
                          <div
                              ref={loupeRef}
                              aria-hidden="true"
                              className="pointer-events-none fixed z-20 rounded-md border-4 border-white shadow-2xl"
                              style={{
                                  width: LENS_WIDTH,
                                  height: LENS_HEIGHT,
                                  opacity: 0,
                                  transform: "translate(-50%, -50%)",
                                  backgroundImage: `url(${src})`,
                                  backgroundRepeat: "no-repeat",
                                  backgroundColor: "#f8f5ef",
                              }}
                          />
                      </div>,
                      document.body
                  )
                : null}
        </>
    )
}
