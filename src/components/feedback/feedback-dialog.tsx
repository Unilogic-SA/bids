"use client"

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { IconHeartFilled } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { sendFeedback } from "@/lib/feedback/actions"
import { FEEDBACK_LIMIT } from "@/lib/feedback/feedback"
import { focusOnOpen } from "@/lib/focus"
import styles from "./feedback-dialog.module.css"

const TRY_AGAIN = "That didn't send. Check your connection and try again."

/**
 * "Give us feedback": one box, then a thank you. What was typed stays here until
 * it is sent, so closing by accident loses nothing.
 */
export function FeedbackDialog({ open, opener, onClose }: { open: boolean; opener: HTMLElement | null; onClose: () => void }) {
  const { account } = useAccount()
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const clientId = useRef<string | null>(null)

  async function send(event?: FormEvent) {
    event?.preventDefault()
    if (sending) return
    if (!message.trim()) return setError("Write something first.")
    setSending(true)
    setError("")
    const result = await sendFeedback({
      message,
      page: window.location.pathname,
      companyId: account.status === "signed-in" ? account.workspace.id : null,
      clientId: (clientId.current ??= crypto.randomUUID())
    }).catch(() => null)
    setSending(false)
    if (!result?.ok) return setError(result?.message ?? TRY_AGAIN)
    clientId.current = null
    setMessage("")
    setSent(true)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        className="sm:max-w-md"
        onCloseAutoFocus={(event) => {
          if (opener?.isConnected) {
            event.preventDefault()
            opener.focus()
          }
        }}
        onAnimationEnd={(event) => {
          // Ready for the next one once it has closed, not while it fades out.
          if (event.target === event.currentTarget && event.currentTarget.dataset.state === "closed") setSent(false)
        }}
      >
        {sent ? (
          <ThankYou onClose={onClose} />
        ) : (
          <form onSubmit={send} className="contents">
            <DialogHeader className="pr-8">
              <DialogTitle>Give us feedback</DialogTitle>
              <DialogDescription>Tell us what works, what doesn&apos;t, or what you wish OpenBids could do.</DialogDescription>
            </DialogHeader>
            <Field data-invalid={Boolean(error) || undefined}>
              <Textarea
                ref={focusOnOpen}
                aria-label="Your feedback"
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "feedback-error" : undefined}
                value={message}
                maxLength={FEEDBACK_LIMIT}
                placeholder="I'd love it if…"
                className="max-h-72 min-h-28 resize-none"
                onChange={(event) => {
                  setMessage(event.target.value)
                  setError("")
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void send()
                }}
              />
              {error ? <FieldError id="feedback-error">{error}</FieldError> : null}
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={sending || !message.trim()}>
                {sending ? "Sending…" : "Send feedback"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

const COLORS = ["bg-primary", "bg-chart-1", "bg-warning", "bg-success", "bg-info", "bg-chart-2"]
/** Fixed spots on an uneven ring, so the burst looks loose without any randomness. */
const PIECES = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2
  const reach = 5 + ((index * 7) % 5)
  return { x: (Math.cos(angle) * reach).toFixed(2), y: (Math.sin(angle) * reach * 0.55 - 2).toFixed(2), turn: 180 + ((index * 97) % 360), delay: (index * 13) % 90 }
})

function ThankYou({ onClose }: { onClose: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  return (
    <div className="flex flex-col items-center gap-4 px-2 pt-8 pb-4 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PIECES.map((piece, index) => (
          <span key={index} className={`${styles.piece} ${COLORS[index % COLORS.length]}`} style={{ "--x": piece.x, "--y": piece.y, "--turn": piece.turn, "--delay": piece.delay } as CSSProperties} />
        ))}
      </div>
      <div className={`relative flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-chart-1 ${styles.heart}`}>
        <IconHeartFilled className="size-7" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1.5">
        <DialogTitle ref={title} tabIndex={-1} className="text-lg font-semibold outline-none">
          Lekker, thank you!
        </DialogTitle>
        <DialogDescription>We value your feedback, and we&apos;ll have a look at this.</DialogDescription>
      </div>
      <Button variant="outline" onClick={onClose}>
        Back to work
      </Button>
    </div>
  )
}
