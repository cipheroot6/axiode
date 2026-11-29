import { test } from "node:test"
import assert from "node:assert/strict"

import { encrypt, decrypt } from "./token-encryption"
import { hashPassword, comparePassword } from "./password"

test("token-encryption - encrypt and decrypt round-trip", async () => {
  process.env.TOKEN_ENCRYPTION_KEY = "test-encryption-key-32-bytes-long!"
  const plaintext = "gho_superSecretOAuthToken12345"

  const encrypted = await encrypt(plaintext)
  assert.notStrictEqual(encrypted, plaintext)
  assert.strictEqual(encrypted.split(":").length, 3)

  const decrypted = await decrypt(encrypted)
  assert.strictEqual(decrypted, plaintext)
})

test("token-encryption - prevents double encryption", async () => {
  process.env.TOKEN_ENCRYPTION_KEY = "test-encryption-key-32-bytes-long!"
  const encryptedOnce = await encrypt("secret-token")
  const encryptedTwice = await encrypt(encryptedOnce)

  assert.strictEqual(encryptedTwice, encryptedOnce)
})

test("token-encryption - decrypt rejects tampered or invalid ciphertext", async () => {
  process.env.TOKEN_ENCRYPTION_KEY = "test-encryption-key-32-bytes-long!"
  const encrypted = await encrypt("secret-token")
  const [iv, tag, cipher] = encrypted.split(":")
  const flipped = (cipher[0] === "a" ? "b" : "a") + cipher.slice(1)

  await assert.rejects(() => decrypt(`${iv}:${tag}:${flipped}`), /Invalid encrypted text format or decryption failed/)
  await assert.rejects(() => decrypt("not-valid-format"), /Invalid encrypted text format or decryption failed/)
})

test("token-encryption - throws when TOKEN_ENCRYPTION_KEY is missing", async () => {
  const prev = process.env.TOKEN_ENCRYPTION_KEY
  delete process.env.TOKEN_ENCRYPTION_KEY
  try {
    await assert.rejects(() => encrypt("abc"), /TOKEN_ENCRYPTION_KEY is not set/)
  } finally {
    if (prev !== undefined) process.env.TOKEN_ENCRYPTION_KEY = prev
  }
})

test("password - hashPassword and comparePassword verify matching and reject wrong passwords", async () => {
  const hash = await hashPassword("correct-horse-battery-staple")
  assert.ok(hash.startsWith("scrypt:"))

  assert.strictEqual(await comparePassword("correct-horse-battery-staple", hash), true)
  assert.strictEqual(await comparePassword("wrong-password", hash), false)
  assert.strictEqual(await comparePassword("anything", "bcrypt:$2b$10$invalid"), false)
  assert.strictEqual(await comparePassword("anything", "scrypt:missing-parts"), false)
})
