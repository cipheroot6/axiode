import { auth } from "./config"

export async function getSession() {
  const session = await auth()
  if (!session?.user) return null
  return session
}

export async function getOptionalSession() {
  return auth()
}
