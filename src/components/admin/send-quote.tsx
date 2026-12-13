"use client"

import { useRef, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { formatRands, parseRandsToCents } from "@/lib/quotes/pricing"
import { sendServiceQuote } from "@/lib/services/admin-actions"
import type { ServiceQuote } from "@/lib/services/thread"

const FAILED = "The quote could not be sent. Please try again."

/** A price and what it covers, sent into the conversation for the customer to accept or decline. */
export function SendQuote({
  requestId,
  customer,
  last,
  replaces,
  onSent,
  children,
}: {
  requestId: string
  customer: string
  /** Fills the form when quoting again. */
  last?: ServiceQuote
  replaces: boolean
  onSent: () => Promise<unknown> | void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState("")
  const [summary, setSummary] = useState("")
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // One id per quote written, so trying again can't send it twice.
  const clientId = useRef("")

  const cents = parseRandsToCents(amount)
  const amountProblem = cents === null || cents < 100 ? "Enter an amount, such as 2500." : cents > 1_000_000_000 ? "That amount is too large." : null
  const summaryProblem = summary.trim() ? null : "Say what the price covers."

  function change(next: boolean) {
    if (sending) return
    if (next) {
      clientId.current = crypto.randomUUID()
      setAmount(last ? String(last.amountCents / 100) : "")
      setSummary(last?.summary ?? "")
      setTried(false)
      setProblem(null)
    }
    setOpen(next)
  }

  async function send() {
    setTried(true)
    if (amountProblem || summaryProblem || cents === null) return
    setSending(true)
    setProblem(null)
    const result = await sendServiceQuote({ requestId, clientId: clientId.current, amountCents: cents, summary }).catch(() => ({ ok: false as const, message: FAILED }))
    if (result.ok) {
      await onSent()
      setOpen(false)
    } else setProblem(result.message)
    setSending(false)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
          className="contents"
        >
          <DialogHeader>
            <DialogTitle>Send a quote</DialogTitle>
            <DialogDescription>
              {customer} can accept or decline it in the conversation.{replaces ? " It replaces the quote they haven't answered yet." : ""}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={tried && amountProblem ? true : undefined}>
              <FieldLabel htmlFor="quote-amount">Price</FieldLabel>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText>R</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  id="quote-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="2 500"
                  value={amount}
                  aria-invalid={tried && amountProblem ? true : undefined}
                  onChange={(event) => setAmount(event.target.value)}
                  className="tabular-nums"
                />
              </InputGroup>
              {tried && amountProblem ? <FieldError>{amountProblem}</FieldError> : <FieldDescription>The full amount they pay.</FieldDescription>}
            </Field>
            <Field data-invalid={tried && summaryProblem ? true : undefined}>
              <FieldLabel htmlFor="quote-summary">What it covers</FieldLabel>
              <Textarea
                id="quote-summary"
                rows={5}
                maxLength={2000}
                value={summary}
                placeholder={"Full tender response, ready to submit.\nFirst draft in 3 working days."}
                aria-invalid={tried && summaryProblem ? true : undefined}
                onChange={(event) => setSummary(event.target.value)}
              />
              {tried && summaryProblem ? <FieldError>{summaryProblem}</FieldError> : null}
            </Field>
            {problem ? <FieldError>{problem}</FieldError> : null}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={sending} onClick={() => change(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? <Spinner data-icon="inline-start" /> : null}
              {cents && !amountProblem ? `Send ${formatRands(cents)} quote` : "Send quote"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
