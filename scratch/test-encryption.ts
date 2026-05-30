import dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { encrypt, decrypt } from "../lib/auth/token-encryption.ts"

async function run() {
  const originalToken = "gho_1234567890abcdefghijklmnopqrstuvwxyz"
  console.log("Original:", originalToken)
  try {
    const encrypted = await encrypt(originalToken)
    console.log("Encrypted:", encrypted)
    
    const doubleEncrypted = await encrypt(encrypted)
    console.log("Double Encrypted:", doubleEncrypted)
    console.log("Guard Prevented Double Encryption:", encrypted === doubleEncrypted)

    const decrypted = await decrypt(doubleEncrypted)
    console.log("Decrypted:", decrypted)
    console.log("Match:", originalToken === decrypted)
  } catch (err) {
    console.error("Encryption/Decryption failed:", err)
  }
}

run()
