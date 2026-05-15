import type { EmailConfig, EmailUserConfig } from "@auth/core/providers/email"
import { sendEmail } from "@/lib/email/client"

/**
 * Custom NextAuth email provider that sends magic-link verification
 * emails via the Brevo transactional email API.
 */
export default function BrevoProvider(
  config?: Partial<EmailUserConfig>
): EmailConfig {
  return {
    id: "email",
    type: "email",
    name: "Email",
    from: process.env.EMAIL_FROM || "noreply@devpulse.app",
    maxAge: 60 * 60, // 1 hour
    async sendVerificationRequest({ identifier: email, url }) {
      await sendEmail({
        to: email,
        subject: "Sign in to DevPulse",
        htmlContent: buildMagicLinkEmail(url),
      })
    },
    options: config as EmailUserConfig,
  }
}

function buildMagicLinkEmail(url: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#000;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="460" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
          <!-- Gradient top bar -->
          <tr>
            <td style="height:3px;background:linear-gradient(90deg,transparent,#6366f1,transparent);"></td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding:48px 40px;">
              <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#fff;letter-spacing:-0.02em;">
                Sign in to DevPulse
              </h1>
              <p style="margin:0 0 32px;font-size:14px;color:#888;line-height:1.6;">
                Click the button below to securely sign in. This link expires in 1 hour.
              </p>
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="border-radius:10px;background:#6366f1;">
                    <a href="${url}" target="_blank" style="display:inline-block;padding:14px 32px;font-size:14px;font-weight:600;color:#fff;text-decoration:none;letter-spacing:0.01em;">
                      Sign in to DevPulse →
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:32px 0 0;font-size:12px;color:#555;line-height:1.6;">
                If you didn't request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.05);font-size:11px;color:#444;">
              DevPulse · Developer Productivity Engine
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
