import test from "node:test"
import assert from "node:assert/strict"
import { isNewLetter, NEW_LETTER_DAYS } from "../src/lib/new-letter"

const now = new Date("2026-12-20T12:00:00Z")

function daysAgo(days: number) {
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
}

test("a letter stays Nou for 14 days after creation", () => {
    assert.equal(isNewLetter({ createdAt: daysAgo(0), status: "ACTIV" }, now), true)
    assert.equal(isNewLetter({ createdAt: daysAgo(NEW_LETTER_DAYS), status: "ACTIV" }, now), true)
    assert.equal(isNewLetter({ createdAt: daysAgo(NEW_LETTER_DAYS + 1), status: "ACTIV" }, now), false)
})

test("complete or closed letters drop the Nou tag inside the window", () => {
    const createdAt = daysAgo(3)
    for (const status of ["FINANTAT", "INCHIS", "IN_ACHIZITIE", "LIVRAT", "FINALIZAT", "EXTERN_FULFILLED"]) {
        assert.equal(isNewLetter({ createdAt, status }, now), false, status)
    }
    assert.equal(isNewLetter({ createdAt, status: "ACTIV", moderationStatus: "fulfilled" }, now), false)
    assert.equal(isNewLetter({ createdAt, status: "ACTIV", externallyFulfilledAt: now }, now), false)
    assert.equal(isNewLetter({ createdAt, status: "ACTIV" }, now), true)
    assert.equal(isNewLetter({ createdAt, status: "NOU" }, now), true)
})
