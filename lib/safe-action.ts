/**
 * Server-action helpers for consistent error handling.
 *
 * Usage:
 *   export const myAction = safeAction(async () => {
 *     // your logic here
 *     return { some: "data" }
 *   })
 *
 * The wrapper:
 *   - Catches all errors and returns ActionResult<T>
 *   - Re-throws Next.js redirect() errors so redirects work
 *   - Logs unexpected errors to console
 *   - Preserves AppError codes in responses
 */

import { AppError } from "@/lib/errors"
import type { ActionResult } from "@/types/actions"
import * as Sentry from "@sentry/nextjs"


// Next.js redirect() throws an error with a digest starting with "NEXT_REDIRECT"
function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: string }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  )
}

/**
 * Wraps a server action with consistent try/catch error handling.
 *
 * @param fn - The action function to wrap
 * @returns A wrapped function that returns ActionResult<T>
 */
export function safeAction<T, Args extends unknown[]>(
  fn: (...args: Args) => Promise<T>,
  actionName?: string
): (...args: Args) => Promise<ActionResult<T>> {
  return async (...args: Args): Promise<ActionResult<T>> => {
    try {
      // Payload size guard (max 50KB) — protects against accidental large client payloads.
      // Measured per-arg with early exit: avoids allocating one giant concatenated string
      // just to check its length, and GCs each arg string immediately after measurement.
      const PAYLOAD_LIMIT = 50 * 1024
      let totalSize = 0
      for (const arg of args) {
        try {
          totalSize += JSON.stringify(arg).length
          if (totalSize > PAYLOAD_LIMIT) {
            return {
              success: false,
              error: "Payload size limit exceeded (max 50KB).",
              code: "PAYLOAD_TOO_LARGE",
            }
          }
        } catch {
          // Non-serializable argument — Zod will catch type errors downstream
        }
      }

      const data = await fn(...args)
      // If the action already returned an error shape, pass it through
      if (
        data &&
        typeof data === "object" &&
        "error" in data &&
        !("success" in data)
      ) {
        return data as unknown as ActionResult<T>
      }
      return { success: true, data }
    } catch (error) {
      // Re-throw Next.js redirect() so the redirect actually happens
      if (isNextRedirect(error)) throw error

      if (error instanceof AppError) {
        return { success: false, error: error.message, code: error.code }
      }

      console.error(`Unhandled server action error${actionName ? ` in ${actionName}` : ''}:`, error)
      Sentry.captureException(error, {
        tags: { action: actionName || "unknown" }
      })
      return {
        success: false,
        error: "An unexpected error occurred. Please try again.",
      }
    }
  }
}

/**
 * Handles an error in an API route context (no redirect concerns).
 * Returns a serializable ActionResult for NextResponse.json().
 */
export function handleApiError(error: unknown): ActionResult<never> {
  if (error instanceof AppError) {
    return { success: false, error: error.message, code: error.code }
  }
  console.error("Unhandled API error:", error)
  Sentry.captureException(error)
  return {
    success: false,
    error: "An unexpected error occurred",
  }
}
