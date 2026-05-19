import { test } from "node:test"
import assert from "node:assert"

import { lastCapturedException, resetMock } from "./sentry-mock"

// Import safeAction and custom errors Relatively
import { safeAction } from "./safe-action"
import { ValidationError, ForbiddenError } from "./errors"

test("safeAction - success path returns wrapped data", async () => {
  resetMock()
  const mockFn = async (x: number) => x * 2
  const wrapped = safeAction(mockFn)
  
  const result = await wrapped(21)
  
  assert.deepStrictEqual(result, { success: true, data: 42 })
  assert.strictEqual(lastCapturedException, null)
})

test("safeAction - ValidationError returns custom error without capturing Sentry", async () => {
  resetMock()
  const mockFn = async () => {
    throw new ValidationError("Invalid field format")
  }
  const wrapped = safeAction(mockFn)
  
  const result = await wrapped()
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Invalid field format",
    code: "VALIDATION_ERROR",
  })
  assert.strictEqual(lastCapturedException, null)
})

test("safeAction - ForbiddenError returns custom error without capturing Sentry", async () => {
  resetMock()
  const mockFn = async () => {
    throw new ForbiddenError("Insufficient permissions")
  }
  const wrapped = safeAction(mockFn)
  
  const result = await wrapped()
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Insufficient permissions",
    code: "FORBIDDEN",
  })
  assert.strictEqual(lastCapturedException, null)
})

test("safeAction - generic Error captures exception in Sentry and returns database error code", async () => {
  resetMock()
  const mockFn = async () => {
    throw new Error("Neon DB connection limit reached")
  }
  const wrapped = safeAction(mockFn)
  
  const result = await wrapped()
  
  assert.strictEqual(result.success, false)
  assert.strictEqual(result.error, "An unexpected error occurred. Please try again.")
  assert.strictEqual(result.code, undefined)
  
  assert.ok(lastCapturedException instanceof Error)
  assert.strictEqual((lastCapturedException as Error).message, "Neon DB connection limit reached")
})
