export let lastCapturedException: unknown = null

export function captureException(err: unknown) {
  lastCapturedException = err
  return "mock-event-id"
}

export function resetMock() {
  lastCapturedException = null
}
