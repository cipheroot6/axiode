export function buildOtpEmailTemplate(
  title: string,
  description: string,
  code: string,
  expirationMinutes: number,
  warningText: string
): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background-color: #0a0a0b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
      <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">${title}</h2>
      <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">${description}</p>
      
      <div style="text-align: center; margin: 32px 0;">
        <span style="display: inline-block; font-family: monospace; font-size: 36px; font-weight: 800; letter-spacing: 0.1em; color: #3b82f6; padding: 12px 28px; border-radius: 12px; background-color: #141416; border: 1px solid #27272a; text-shadow: 0 0 10px rgba(59, 130, 246, 0.1);">${code}</span>
      </div>
      
      <p style="color: #71717a; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">This code is highly sensitive and will expire in <strong>${expirationMinutes} minutes</strong>. ${warningText}</p>
      <hr style="border: 0; border-top: 1px solid #27272a; margin-bottom: 20px;" />
      <p style="color: #52525b; font-size: 12px; text-align: center; margin: 0;">Axiode Security Alerts</p>
    </div>
  `
}

export function buildLinkEmailTemplate(
  title: string,
  description: string,
  buttonText: string,
  link: string,
  footerText: string = "Axiode Security Alerts"
): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #09090b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
      <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">${title}</h2>
      <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">${description}</p>
      <div style="margin-bottom: 28px;">
        <a href="${link}" style="display: inline-block; background-color: #3b82f6; color: #ffffff; font-weight: 700; font-size: 15px; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);">${buttonText}</a>
      </div>
      <p style="color: #71717a; font-size: 13px; line-height: 1.5;">If the button doesn't work, copy and paste this link into your browser:<br/>
      <a href="${link}" style="color: #3b82f6; text-decoration: underline;">${link}</a></p>
      <hr style="border: 0; border-top: 1px solid #27272a; margin-bottom: 20px; margin-top: 24px;" />
      <p style="color: #52525b; font-size: 12px; text-align: center; margin: 0;">${footerText}</p>
    </div>
  `
}
