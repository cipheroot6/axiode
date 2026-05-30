const ALGORITHM = "AES-GCM"
const IV_LENGTH = 12

async function getKey(): Promise<CryptoKey> {
  const raw = process.env.TOKEN_ENCRYPTION_KEY
  if (!raw) throw new Error("TOKEN_ENCRYPTION_KEY is not set")
  
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(raw),
    "HKDF",
    false,
    ["deriveKey"]
  )
  
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new TextEncoder().encode("axiode-token-encryption-salt"),
      info: new TextEncoder().encode("axiode-token-encryption-info"),
    },
    baseKey,
    { name: ALGORITHM, length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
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
  // Prevent double encryption
  if (text.split(":").length === 3 && /^[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/i.test(text)) {
    return text
  }

  const key = await getKey()
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const encrypted = await crypto.subtle.encrypt({ name: ALGORITHM, iv }, key, new TextEncoder().encode(text))
  const combined = new Uint8Array(encrypted)
  const authTag = combined.slice(-16)
  const ciphertext = combined.slice(0, -16)
  return `${toHex(iv)}:${toHex(authTag)}:${toHex(ciphertext)}`
}

async function decryptOnce(encryptedText: string): Promise<string> {
  const parts = encryptedText.split(":")
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted text format")
  }
  const [ivHex, authTagHex, ciphertextHex] = parts
  const iv = fromHex(ivHex)
  const authTag = fromHex(authTagHex)
  const ciphertext = fromHex(ciphertextHex)

  const combined = new Uint8Array(ciphertext.length + authTag.length)
  combined.set(ciphertext)
  combined.set(authTag, ciphertext.length)

  const key = await getKey()
  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv: iv.buffer as ArrayBuffer },
    key,
    combined.buffer as ArrayBuffer
  )
  return new TextDecoder().decode(decrypted)
}

export async function decrypt(encryptedText: string): Promise<string> {
  let current = encryptedText
  let attempts = 0

  // Recursively decrypt if the format matches an encrypted string
  // Max 3 iterations to prevent infinite loops in highly unexpected scenarios
  while (
    attempts < 3 &&
    current &&
    current.split(":").length === 3 &&
    /^[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/i.test(current)
  ) {
    try {
      const next = await decryptOnce(current)
      if (next === current) break
      current = next
      attempts++
    } catch {
      // If decryption fails, the string might look like an encrypted string
      // but isn't actually (e.g. a raw token that happens to match the regex).
      // In this case, we stop and return the current string.
      break
    }
  }

  // If we couldn't even decrypt once, throw an error
  if (attempts === 0) {
    throw new Error("Invalid encrypted text format or decryption failed")
  }

  return current
}

