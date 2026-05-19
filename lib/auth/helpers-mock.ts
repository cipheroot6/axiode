export let mockSession: unknown = null

export function setMockSession(session: unknown) {
  mockSession = session
}

export async function getSession() {
  return mockSession
}
