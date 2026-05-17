import { db } from "@/lib/db"
import { githubConnections, githubEvents, workspaceMembers } from "@/lib/db/schema"
import { createGitHubClient } from "./client"
import { redis } from "@/lib/upstash/redis"
import { eq } from "drizzle-orm"

type GitHubError = {
  status?: number
  response?: {
    headers?: {
      "x-ratelimit-remaining"?: string
      "x-ratelimit-reset"?: string
    }
  }
}

async function withBackoff<T>(
  fn: () => Promise<T>,
  retries = 3,
  baseDelayMs = 1000
): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn()
    } catch (error: unknown) {
      const ghError = error as GitHubError
      const isRateLimit =
        ghError?.status === 429 ||
        (ghError?.status === 403 && ghError?.response?.headers?.["x-ratelimit-remaining"] === "0")

      if (isRateLimit && attempt < retries) {
        // GitHub tells you exactly when the window resets
        const resetAt = ghError?.response?.headers?.["x-ratelimit-reset"]
        const waitMs = resetAt
          ? Math.max((Number(resetAt) * 1000) - Date.now(), 0)
          : baseDelayMs * Math.pow(2, attempt)

        console.warn(`GitHub rate limited. Waiting ${waitMs}ms before retry ${attempt + 1}`)
        await new Promise((res) => setTimeout(res, waitMs))
        continue
      }

      throw error
    }
  }
  throw new Error("Max retries exceeded")
}

export async function syncUserGitHub(userId: string) {
  const connection = await db.query.githubConnections.findFirst({
    where: eq(githubConnections.userId, userId),
  })

  if (!connection || connection.disconnected) return

  const cooldownKey = `github:ratelimit:${userId}`
  const cooldownUntil = await redis.get<number>(cooldownKey)
  if (cooldownUntil && Date.now() < cooldownUntil) {
    console.log(`Skipping GitHub sync for ${userId} — rate limit cooldown until ${new Date(cooldownUntil)}`)
    return
  }

  const octokit = createGitHubClient(connection.accessToken)

  try {
    const since = connection.lastSyncedAt?.toISOString() ??
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    // Only fetch recently pushed repos — reduces API calls significantly
    const { data: repos } = await withBackoff(() =>
      octokit.repos.listForAuthenticatedUser({
        sort: "pushed",
        direction: "desc",
        per_page: 10, // 10 repos max per sync — not 30. Reduces calls by 3x
      })
    )

    const membership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, userId),
    })
    if (!membership) return

    const events: typeof githubEvents.$inferInsert[] = []

    for (const repo of repos) {
      // Skip repos not pushed to since last sync — avoids wasted API calls
      if (connection.lastSyncedAt && repo.pushed_at) {
        const repoPushedAt = new Date(repo.pushed_at)
        if (repoPushedAt < connection.lastSyncedAt) continue
      }

      try {
        const { data: commits } = await withBackoff(() =>
          octokit.repos.listCommits({
            owner: repo.owner.login,
            repo: repo.name,
            author: connection.username,
            since,
            per_page: 20, // 20 commits max per repo per sync
          })
        )

        for (const commit of commits) {
          events.push({
            userId,
            workspaceId: membership.workspaceId,
            repo: repo.full_name,
            eventType: "push",
            language: repo.language ?? null,
            sha: commit.sha,
            message: commit.commit.message.slice(0, 200),
            occurredAt: new Date(commit.commit.author?.date ?? Date.now()),
          })
        }
      } catch (repoError: unknown) {
        const ghRepoError = repoError as GitHubError
        // Individual repo may be inaccessible or deleted — skip it, don't crash the whole sync
        if (ghRepoError?.status !== 404 && ghRepoError?.status !== 403) {
          console.error(`Error syncing repo ${repo.full_name}:`, repoError)
        }
      }
    }

    if (events.length > 0) {
      // onConflictDoNothing prevents duplicate rows if a sha was already synced
      await db.insert(githubEvents).values(events).onConflictDoNothing()
    }

    await db
      .update(githubConnections)
      .set({ lastSyncedAt: new Date() })
      .where(eq(githubConnections.userId, userId))

  } catch (error: unknown) {
    const ghError = error as GitHubError
    if (ghError?.status === 401) {
      // Token was revoked by the user on GitHub — mark disconnected so cron skips them
      await db
        .update(githubConnections)
        .set({ disconnected: true })
        .where(eq(githubConnections.userId, userId))
      return
    }

    if (
      ghError?.status === 429 ||
      (ghError?.status === 403 && ghError?.response?.headers?.["x-ratelimit-remaining"] === "0")
    ) {
      // Store cooldown in Redis so the next cron run skips this user
      const resetAt = ghError?.response?.headers?.["x-ratelimit-reset"]
      const cooldownUntilMs = resetAt
        ? Number(resetAt) * 1000
        : Date.now() + 60 * 60 * 1000

      await redis.set(cooldownKey, cooldownUntilMs, {
        pxat: cooldownUntilMs,
      })

      console.warn(`GitHub rate limit hit for user ${userId}. Cooldown set until ${new Date(cooldownUntilMs)}`)
      return
    }

    throw error
  }
}
