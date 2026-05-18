function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

export function weeklyReportTemplate({
  name,
  totalHours,
  topLanguage,
  streak,
  sessionsCount,
}: {
  name: string
  totalHours: number
  topLanguage: string
  streak: number
  sessionsCount: number
}): string {
  const safeName = escapeHtml(name)
  const safeTopLanguage = escapeHtml(topLanguage)

  return `
    <!DOCTYPE html>
    <html>
    <body style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h1 style="color: #111;">Your weekly coding report</h1>
      <p>Hey ${safeName}, here's what you shipped this week.</p>
      <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <p><strong>${totalHours.toFixed(1)}h</strong> total coding time</p>
        <p><strong>${sessionsCount}</strong> sessions logged</p>
        <p><strong>${safeTopLanguage}</strong> top language</p>
        <p><strong>${streak} day</strong> streak</p>
      </div>
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/analytics"
         style="background: #111; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none;">
        View full analytics
      </a>
    </body>
    </html>
  `
}
