import assert from "node:assert/strict"
import { publicDonorLabel } from "../src/lib/public-donor-name"

assert.equal(publicDonorLabel("Gigel Dumitru", false), "Gigel D.")
assert.equal(publicDonorLabel("Maria Popescu", false), "Maria P.")
assert.equal(publicDonorLabel("Andrei", false), "Andrei")
assert.equal(publicDonorLabel("Gigel Dumitru", true), "Anonim")
assert.equal(publicDonorLabel("Anonim", true), "Anonim")
assert.equal(publicDonorLabel("", false), "Anonim")
assert.equal(publicDonorLabel(null, false), "Anonim")
assert.equal(publicDonorLabel("Ana Maria Popescu", false), "Ana P.")
console.log("ok")
