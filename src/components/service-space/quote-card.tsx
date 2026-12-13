"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { formatRands } from "@/lib/quotes/pricing"
import type { ServiceSide, StatusTone } from "@/lib/services/status"
import type { ServiceQuote } from "@/lib/services/thread"
import { cn } from "@/lib/utils"
import { dateOf } from "./format"

/** The customer's answer to a quote. Resolves to a problem to show, or null once saved. */
export type AnswerQuote = (quoteId: string, accept: boolean) => Promise<string | null>

const ANSWERS: Record<ServiceQuote["status"], { customer: string; team: string; tone: StatusTone }> = {
  sent: { customer: "Waiting for your answer", team: "Waiting for an answer", tone: "warning" },
  accepted: { customer: "Accepted", team: "Accepted", tone: "success" },
  declined: { customer: "Declined", team: "Declined", tone: "muted" },
  replaced: { customer: "Replaced by a newer quote", team: "Replaced by a newer quote", tone: "muted" },
}
const TONE_TEXT: Record<StatusTone, string> = { warning: "text-warning", success: "text-success", info: "text-info", muted: "text-muted-foreground" }

/** Where a quote sits in the conversation. */
export const quoteElementId = (id: string) => `quote-${id}`

/**
 * The quote that counts, for the details. While it waits for an answer and the
 * conversation beside it shows it in full, a line that leads there is enough.
 */
export function QuoteInDetails({ quote, side, onAnswer, inChat }: { quote: ServiceQuote; side: ServiceSide; onAnswer?: AnswerQuote; inChat: boolean }) {
  const short = inChat && quote.status === "sent"
  return (
    <>
      <QuoteCard quote={quote} side={side} onAnswer={onAnswer} className={cn("max-w-none", short && "lg:hidden")} />
      {short ? (
        <div className="hidden items-center justify-between gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 lg:flex">
          <div className="min-w-0">
            <p className="font-semibold tabular-nums">{formatRands(quote.amountCents)}</p>
            <p className={cn("text-xs font-medium", TONE_TEXT[ANSWERS.sent.tone])}>{ANSWERS.sent[side]}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById(quoteElementId(quote.id))?.scrollIntoView({ block: "center", behavior: "smooth" })}>
            See quote
          </Button>
        </div>
      ) : null}
    </>
  )
}

export function QuoteCard({
  quote,
  side,
  onAnswer,
  className,
}: {
  quote: ServiceQuote
  side: ServiceSide
  onAnswer?: AnswerQuote
  className?: string
}) {
  const [asking, setAsking] = useState<"accept" | "decline" | null>(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const state = ANSWERS[quote.status]
  const open = quote.status === "sent"
  // Keeps the words steady while the dialog closes.
  const [last, setLast] = useState<"accept" | "decline">("accept")

  function ask(answer: "accept" | "decline") {
    setProblem(null)
    setLast(answer)
    setAsking(answer)
  }

  async function answer() {
    if (!onAnswer || !asking) return
    setSaving(true)
    const failed = await onAnswer(quote.id, asking === "accept")
    setSaving(false)
    if (failed) setProblem(failed)
    else setAsking(null)
  }

  return (
    <Card size="sm" className={cn("w-full max-w-sm text-left", quote.status === "replaced" && "opacity-60", className)}>
      <CardHeader>
        <CardDescription>Quote · {dateOf(quote.at)}</CardDescription>
        <CardTitle className="text-xl! font-semibold tracking-tight tabular-nums">{formatRands(quote.amountCents)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">{quote.summary}</p>
        <p className={cn("text-xs font-medium", TONE_TEXT[state.tone])}>
          {state[side]}
          {quote.respondedAt && quote.status !== "replaced" ? ` on ${dateOf(quote.respondedAt)}` : null}
        </p>
      </CardContent>
      {open && onAnswer ? (
        <CardFooter className="gap-2">
          <Button type="button" className="flex-1" onClick={() => ask("accept")}>
            Accept quote
          </Button>
          <Button type="button" variant="outline" onClick={() => ask("decline")}>
            Decline
          </Button>
          <Dialog open={asking !== null} onOpenChange={(next) => !next && !saving && setAsking(null)}>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle>{last === "accept" ? `Accept ${formatRands(quote.amountCents)}?` : "Decline this quote?"}</DialogTitle>
                <DialogDescription>
                  {last === "accept"
                    ? "We'll start work on it. Nothing is charged in the app; we'll arrange payment with you in the chat."
                    : "Nothing is charged. Tell us in the chat what would work for you and we can quote again."}
                </DialogDescription>
              </DialogHeader>
              {problem ? (
                <p role="alert" className="text-sm text-destructive">
                  {problem}
                </p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setAsking(null)}>
                  Not now
                </Button>
                <Button type="button" disabled={saving} variant={last === "accept" ? "default" : "destructive"} onClick={() => void answer()}>
                  {saving ? <Spinner data-icon="inline-start" /> : null}
                  {last === "accept" ? "Accept quote" : "Decline quote"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      ) : null}
    </Card>
  )
}
