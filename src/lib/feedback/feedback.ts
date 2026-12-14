import { z } from "zod"

export const FEEDBACK_LIMIT = 2000

export const feedbackSchema = z
  .object({
    message: z.string().trim().min(1, "Write something first.").max(FEEDBACK_LIMIT, `Keep it under ${FEEDBACK_LIMIT.toLocaleString("en-US")} characters.`),
    /** Where it was sent from: the path only, never its query. */
    page: z.string().nullable().transform(feedbackPage),
    companyId: z.uuid().nullable(),
    /** Chosen by the browser, so a second try after a dropped reply adds nothing. */
    clientId: z.uuid()
  })
  .strict()
export type FeedbackInput = z.input<typeof feedbackSchema>
export type FeedbackResult = { ok: true } | { ok: false; message: string }

export function feedbackPage(value: string | null) {
  const path = value?.split(/[?#]/)[0] ?? ""
  return /^\/(?!\/)/.test(path) ? path.slice(0, 300) : null
}

export type FeedbackView = "new" | "done"
export const parseFeedbackView = (value: string | string[] | undefined): FeedbackView => (value === "done" ? "done" : "new")
