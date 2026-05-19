import { test } from "node:test"
import assert from "node:assert"

import { setMockSession } from "./helpers-mock"
import { setMockWorkspaceMember } from "../db/db-mock"
import { requireWorkspaceRole } from "./guards"

test("requireWorkspaceRole - unauthorized if session does not exist", async () => {
  setMockSession(null)
  
  const result = await requireWorkspaceRole("workspace-123")
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Unauthorized",
  })
})

test("requireWorkspaceRole - invalid uuid format validation", async () => {
  setMockSession({ user: { id: "user-123" } })
  
  const result = await requireWorkspaceRole("invalid-uuid-format")
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Invalid workspace ID format",
  })
})

test("requireWorkspaceRole - user not in workspace membership", async () => {
  setMockSession({ user: { id: "user-123" } })
  setMockWorkspaceMember(null)
  
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const result = await requireWorkspaceRole(workspaceId)
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Unauthorized or insufficient permissions",
  })
})

test("requireWorkspaceRole - success paths map role correctly", async () => {
  setMockSession({ user: { id: "user-123" } })
  setMockWorkspaceMember({
    id: "membership-123",
    workspaceId: "7a7522f1-628b-4a5f-a39c-29ea02674391",
    userId: "user-123",
    role: "co_owner",
  })
  
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const result = await requireWorkspaceRole(workspaceId)
  
  assert.deepStrictEqual(result, {
    success: true,
    data: {
      userId: "user-123",
      role: "co_owner",
      workspaceId,
      membershipId: "membership-123",
    },
  })
})
