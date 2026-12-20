import { createHash } from "node:crypto"
export function hashDocument(document: string) {
    return createHash("sha256").update(document, "utf8").digest("hex")
}
export function acceptanceEvidence(documentHash: string, signer: string, signerId: string, signedAt: Date, identification: string) {
    return hashDocument(JSON.stringify({version:1, documentHash, signer, signerId, signedAt: signedAt.toISOString(), identification}))
}
