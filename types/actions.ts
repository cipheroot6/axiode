/**
 * Shared return types for server actions and API routes.
 *
 * Convention:
 *   - success: true  + optional data  → operation succeeded
 *   - success: false + error message   → operation failed
 *
 * Server actions MUST return ActionResult<T> (serializable).
 * API routes return NextResponse.json(actionResult).
 */

export type ActionResult<T = void> =
  | { success: true; data?: T }
  | { success: false; error: string; code?: string }
