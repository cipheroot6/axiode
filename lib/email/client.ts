const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"

export async function sendEmail(params: {
  to: string
  subject: string
  htmlContent: string
}) {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is not set")
  }

  const response = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: "DevPulse",
        email: process.env.EMAIL_FROM || "noreply@devpulse.app",
      },
      to: [{ email: params.to }],
      subject: params.subject,
      htmlContent: params.htmlContent,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Brevo API error: ${response.status} — ${error}`)
  }

  return response.json()
}

export async function sendWeeklyReport(userId: string) {
  // TODO: implement — generate and send weekly report
}
