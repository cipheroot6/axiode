import { NextRequest, NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { syncUserGitHub } from "@/lib/github/sync"

async function handler(req: NextRequest) {
  const { userId } = await req.json()

  if (!userId) {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 })
  }

  await syncUserGitHub(userId)

  return NextResponse.json({ ok: true, userId })
}

export const POST = verifySignatureAppRouter(handler)
