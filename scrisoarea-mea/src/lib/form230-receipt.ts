import { createHmac, timingSafeEqual } from "node:crypto"

export const FORM230_RECEIPT_COOKIE = "vph_230_receipt"
export const FORM230_RECEIPT_PATH = "/directioneaza-35/confirmare"
export const FORM230_RECEIPT_SECONDS = 30 * 60

function sign(value: string, secret: string) {
    return createHmac("sha256", secret).update(`form230-receipt-v1:${value}`).digest("base64url")
}

export function makeForm230Receipt(id: string, secret: string, now = Date.now()) {
    const payload = `${id}.${now + FORM230_RECEIPT_SECONDS * 1000}`
    return `${payload}.${sign(payload, secret)}`
}

export function verifyForm230Receipt(token: string | undefined, secret: string, now = Date.now()) {
    if (!token || !secret || token.length > 200) return null
    const [id, expires, signature, extra] = token.split(".")
    if (!id || !/^[a-zA-Z0-9-]+$/.test(id) || !/^\d{13}$/.test(expires ?? "") || !signature || extra !== undefined) return null
    if (Number(expires) <= now) return null
    const expected = Buffer.from(sign(`${id}.${expires}`, secret))
    const supplied = Buffer.from(signature)
    return (supplied.length === expected.length && timingSafeEqual(expected, supplied)) ? id : null
}
