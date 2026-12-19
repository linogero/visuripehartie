import test from "node:test"
import assert from "node:assert/strict"
import { impactCredit, impactDate, impactWish, publicProofUrl } from "../src/lib/impact-display"

test("credit never exposes an unapproved name", () => {
    assert.equal(impactCredit("Nume Fictiv", false, false), "Îndeplinită de un binefăcător anonim")
    assert.equal(impactCredit("Nume Fictiv", false, true), "Îndeplinită cu sprijinul comunității")
    assert.equal(impactCredit("Nume Fictiv", true, false), "Îndeplinită de Nume Fictiv")
})
test("wish comes from the approved list, with fallback for older records", () => {
    assert.equal(impactWish('[{"name":"Ghiozdan"},{"name":"Caiete"}]', "", "Educație"), "Ghiozdan, Caiete")
    assert.equal(impactWish("invalid", "Rechizite", "Educație"), "Rechizite")
    assert.equal(impactWish(null, "", "Educație"), "Educație")
})
test("placeholders and unsafe proof references are not accepted", () => {
    assert.equal(publicProofUrl("https://placehold.co/800x600"), false)
    assert.equal(publicProofUrl("https://test.tld/file?text=Error"), false)
    assert.equal(publicProofUrl("//test.tld/photo.png"), false)
    assert.equal(publicProofUrl("https://test.tld/photo.png"), true)
    assert.equal(publicProofUrl("/uploads/proof.jpg"), true)
})
test("date reflects Romania time", () => {
    assert.match(impactDate(new Date("2026-10-04T22:30:00Z")), /^5 octombrie 2026$/)
})
