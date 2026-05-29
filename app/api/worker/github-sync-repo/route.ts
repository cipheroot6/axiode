import { NextRequest, NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { syncSingleGitHubRepo } from "@/lib/github/sync"

async function handler(req: NextRequest) {
  const { userId, owner, repoName, since, language } = await req.json()

  if (!userId || !owner || !repoName || !since) {
    return NextResponse.json({ error: "Missing required parameters" }, { status: 400 })
  }

  await syncSingleGitHubRepo(userId, owner, repoName, since, language)

  return NextResponse.json({ ok: true, userId, repo: `${owner}/${repoName}` })
}

export const POST = verifySignatureAppRouter(handler)
