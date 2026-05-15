const ALGORITHM = "AES-GCM"
const IV_LENGTH = 12

async function getKey(): Promise<CryptoKey> {
  const raw = process.env.TOKEN_ENCRYPTION_KEY
  if (!raw) throw new Error("TOKEN_ENCRYPTION_KEY is not set")
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))
  return crypto.subtle.importKey("raw", hash, { name: ALGORITHM }, false, ["encrypt", "decrypt"])
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("")
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16)
  }
  return bytes
}

export async function encrypt(text: string): Promise<string> {
  const key = await getKey()
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const encrypted = await crypto.subtle.encrypt({ name: ALGORITHM, iv }, key, new TextEncoder().encode(text))
  const combined = new Uint8Array(encrypted)
  const authTag = combined.slice(-16)
  const ciphertext = combined.slice(0, -16)
  return `${toHex(iv)}:${toHex(authTag)}:${toHex(ciphertext)}`
}
