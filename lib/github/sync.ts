import { db } from "@/lib/db"
import { githubConnections, githubEvents } from "@/lib/db/schema"
import { createGitHubClient } from "./client"
import { redis } from "@/lib/upstash/redis"
import { eq } from "drizzle-orm"
import { qstash } from "@/lib/upstash/qstash"
import { APP_URL } from "@/lib/constants"
import { decrypt } from "@/lib/auth/token-encryption"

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

/**
 * Dispatcher (Stage 1):
 * Fetches user connections, lists active repositories, and schedules QStash sync tasks
 * for each repository separately.
 */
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

  const decryptedToken = await decrypt(connection.accessToken)
  const octokit = createGitHubClient(decryptedToken)

  try {
    const since = connection.lastSyncedAt?.toISOString() ??
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    // Only fetch recently pushed repos — reduces API calls significantly
    const { data: repos } = await withBackoff(() =>
      octokit.repos.listForAuthenticatedUser({
        sort: "pushed",
        direction: "desc",
        per_page: 10, // 10 repos max per sync
      })
    )

    // Schedule a parallel worker task for each repository
    for (const repo of repos) {
      if (connection.lastSyncedAt && repo.pushed_at) {
        const repoPushedAt = new Date(repo.pushed_at)
        if (repoPushedAt < connection.lastSyncedAt) continue
      }

      try {
        await qstash.publishJSON({
          url: `${APP_URL}/api/worker/github-sync-repo`,
          body: {
            userId,
            owner: repo.owner.login,
            repoName: repo.name,
            language: repo.language ?? null,
            since,
          },
        })
      } catch (qstashError) {
        console.error(`Failed to publish QStash job for repo ${repo.name}:`, qstashError)
        // We do NOT throw here. If one job fails to queue (e.g., QStash token is invalid), 
        // we shouldn't tear down the entire GitHub connection.
      }
    }

    // Safely update lastSyncedAt once all jobs have been queued
    await db
      .update(githubConnections)
      .set({ lastSyncedAt: new Date() })
      .where(eq(githubConnections.userId, userId))

  } catch (error: unknown) {
    const ghError = error as GitHubError
    if (ghError?.status === 401) {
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

/**
 * Worker (Stage 2):
 * Syncs commit history for a single repository to avoid serverless function timeouts.
 */
export async function syncSingleGitHubRepo(
  userId: string,
  owner: string,
  repoName: string,
  since: string,
  language: string | null = null
) {
  const connection = await db.query.githubConnections.findFirst({
    where: eq(githubConnections.userId, userId),
  })

  if (!connection || connection.disconnected) return

  const decryptedToken = await decrypt(connection.accessToken)
  const octokit = createGitHubClient(decryptedToken)

  try {
    const { data: commits } = await withBackoff(() =>
      octokit.repos.listCommits({
        owner,
        repo: repoName,
        author: connection.username,
        since,
        per_page: 20,
      })
    )

    const events: typeof githubEvents.$inferInsert[] = []

    for (const commit of commits) {
      events.push({
        userId,
        repo: `${owner}/${repoName}`,
        eventType: "push",
        language,
        sha: commit.sha,
        message: commit.commit.message.slice(0, 200),
        occurredAt: new Date(commit.commit.author?.date ?? Date.now()),
      })
    }

    if (events.length > 0) {
      await db.insert(githubEvents).values(events).onConflictDoNothing()
    }
  } catch (error: unknown) {
    const ghError = error as GitHubError
    // Ignore individual repository scope exclusions (like deleted repos or changes in scopes)
    if (ghError?.status !== 404 && ghError?.status !== 403) {
      console.error(`Error syncing repo ${owner}/${repoName}:`, error)
      throw error
    }
  }
}
