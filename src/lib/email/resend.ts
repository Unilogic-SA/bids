import type { EmailOutcome } from "./invitation-delivery"

export type ResendMessage = {
  from: string
  to: string[]
  subject: string
  html: string
  text: string
  replyTo?: string
  /** One per logical message, so a retry never sends it twice. */
  idempotencyKey: string
}

/**
 * Sends one message through Resend with short, bounded retries (same policy as
 * workspace invitations). Never throws and never logs; callers log the outcome
 * code without personal details.
 */
export async function sendResendEmail(message: ResendMessage, transport: typeof fetch = fetch): Promise<EmailOutcome> {
  const key = process.env.RESEND_API_KEY
  if (!key || !message.from || !message.to.length) return { status: "failed", code: "configuration" }
  const body = JSON.stringify({
    from: message.from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    ...(message.replyTo ? { reply_to: message.replyTo } : {}),
  })
  const deadline = Date.now() + 10000
  let outcome: EmailOutcome = { status: "unknown", code: "transport" }
  for (let attempt = 0; attempt < 3 && Date.now() < deadline; attempt++) {
    try {
      const response = await transport("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": message.idempotencyKey,
        },
        body,
        signal: AbortSignal.timeout(Math.max(1, Math.min(4000, deadline - Date.now()))),
      })
      if (response.ok) {
        const data = await response.json().catch(() => null)
        return typeof data?.id === "string" ? { status: "sent", providerId: data.id } : { status: "unknown", code: "provider" }
      }
      if (response.status !== 429 && response.status < 500) return { status: "failed", code: "rejected" }
      outcome = { status: response.status === 429 ? "failed" : "unknown", code: response.status === 429 ? "rate_limit" : "provider" }
      const header = response.headers.get("retry-after")
      const seconds = Number(header)
      const delay = header ? (Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now()) : 250 * (attempt + 1)
      if (delay > deadline - Date.now() || delay > 3000) return outcome
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, Math.max(0, delay)))
    } catch (error) {
      outcome = {
        status: "unknown",
        code: error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name) ? "timeout" : "transport",
      }
    }
  }
  return outcome
}
