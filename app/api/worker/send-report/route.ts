import { NextRequest, NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { sendEmail } from "@/lib/email/client"
import { weeklyReportTemplate } from "@/lib/email/templates/weekly-report"
import {
  getActivityHeatmap,
  getLanguageBreakdown,
  getCodingStreak,
} from "@/lib/db/queries/analytics"
import { AppError, ValidationError } from "@/lib/errors"
import { handleApiError } from "@/lib/safe-action"

async function handler(req: NextRequest) {
  try {
    const { userId } = await req.json()

    if (!userId) {
      throw new ValidationError("Missing userId")
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    })

    if (!user?.email) {
      return NextResponse.json({ skipped: true, reason: "No email" })
    }

    const [heatmap, languages, streak] = await Promise.all([
      getActivityHeatmap(userId, 7),
      getLanguageBreakdown(userId, 7),
      getCodingStreak(userId),
    ])

    const totalSeconds = heatmap.reduce((sum, d) => sum + Number(d.totalSeconds), 0)

    if (totalSeconds === 0) {
      return NextResponse.json({ skipped: true, reason: "No activity this week" })
    }

    const topLanguage = languages[0]?.language ?? "N/A"

    await sendEmail({
      to: user.email,
      subject: "Your Axiode weekly report",
      html: weeklyReportTemplate({
        name: user.name ?? "there",
        totalHours: totalSeconds / 3600,
        topLanguage,
        streak,
        sessionsCount: heatmap.length,
      }),
    })

    return NextResponse.json({ ok: true, userId })
  } catch (error) {
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(handleApiError(error), { status })
  }
}

export const POST = verifySignatureAppRouter(handler)
