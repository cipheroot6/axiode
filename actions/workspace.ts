"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers, workspaceInvites } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createWorkspaceSchema, inviteMemberSchema } from "@/lib/validations/workspace"
import { eq, and, count } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays } from "date-fns"
import { APP_URL } from "@/lib/constants"
import { TRIAL } from "@/lib/constants"

export async function createWorkspace(data: unknown) {
  const session = await getSession()
  const parsed = createWorkspaceSchema.safeParse(data)
  if (!parsed.success) throw new Error("Invalid input")

  const { name, slug } = parsed.data

  const existing = await db.query.workspaces.findFirst({
    where: eq(workspaces.slug, slug),
  })
  if (existing) throw new Error("Slug already taken")

  const inviteToken = randomBytes(16).toString("hex")

  const [workspace] = await db
    .insert(workspaces)
    .values({
      name,
      slug,
      inviteToken,
      // Every new workspace gets a 7-day trial immediately — no plan selected yet
      trialEndsAt: addDays(new Date(), TRIAL.durationDays),
    })
    .returning()

  if (!workspace.id || !session?.user?.id) throw new Error("Failed to create workspace")

  // Add creator as owner
  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.user.id,
    role: "owner",
  })

  revalidatePath("/dashboard")
  return {
    ...workspace,
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${workspace.inviteToken}`,
  }
}

export async function inviteMember(workspaceId: string, data: unknown) {
  const session = await getSession()
  if (!session?.user?.id) throw new Error("Unauthorized")
  const parsed = inviteMemberSchema.safeParse(data)
  if (!parsed.success) throw new Error("Invalid input")

  // Verify inviter is owner
  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership || membership.role !== "owner") throw new Error("Unauthorized")

  // Check current dev count
  const [{ value: currentCount }] = await db
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId))

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })

  // During trial: hard cap at 25 devs
  // During paid plan: cap at the plan's maxDevs limit
  const isTrial = workspace?.trialEndsAt && new Date() < workspace.trialEndsAt && !workspace.lsSubscriptionId
  if (isTrial && currentCount >= TRIAL.maxDevsAllowed) {
    throw new Error(
      "Trial workspaces support up to 25 developers. Upgrade to the Scale or Ultra plan to add more."
    )
  }

  const token = randomBytes(32).toString("hex")

  await db.insert(workspaceInvites).values({
    workspaceId,
    email: parsed.data.email,
    token,
    role: parsed.data.role,
    expiresAt: addDays(new Date(), 7),
  })

  // TODO: send invite email via Brevo in Phase 11
  return { token }
}

export async function acceptInvite(token: string) {
  const session = await getSession()
  if (!session?.user?.id) throw new Error("Unauthorized")

  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })

  if (!invite) throw new Error("Invite not found")
  if (invite.expiresAt < new Date()) throw new Error("Invite expired")
  if (!session.user.email || invite.email !== session.user.email) throw new Error("Email mismatch")

  await db.insert(workspaceMembers).values({
    workspaceId: invite.workspaceId,
    userId: session.user.id,
    role: invite.role,
  })

  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))

  revalidatePath("/dashboard")
}

export async function removeMember(workspaceId: string, userId: string) {
  const session = await getSession()
  if (!session?.user?.id) throw new Error("Unauthorized")

  const callerMembership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!callerMembership || callerMembership.role !== "owner") throw new Error("Unauthorized")
  if (userId === session.user.id) throw new Error("Cannot remove yourself as owner")

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  revalidatePath("/team")
}
