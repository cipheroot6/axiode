import { Octokit } from "@octokit/rest"
import { db } from "@/lib/db"
import { githubConnections } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

export function createGitHubClient(accessToken: string) {
  return new Octokit({ auth: accessToken })
}

export async function getGitHubClient(userId: string) {
  const connection = await db.query.githubConnections.findFirst({
    where: eq(githubConnections.userId, userId),
  })
  if (!connection || connection.disconnected) return null
  return createGitHubClient(connection.accessToken)
}
