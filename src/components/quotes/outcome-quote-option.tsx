"use client"
import { useEffect, useMemo } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { outcomeQuoteOffer } from "@/lib/quotes/outcome"
import type { BidOutcome } from "@/lib/workspace/types"
import { useBidQuote, useBidQuotesState, type BidQuotesState } from "./bid-quote-chip"

type Offer = ReturnType<typeof outcomeQuoteOffer>

/** "Also mark Quote 110958 as accepted", ticked by default. Nothing when there's no sent quote. */
export function OutcomeQuoteOption({ offer, checked, disabled, onCheckedChange }: { offer: Offer; checked: boolean; disabled?: boolean; onCheckedChange: (checked: boolean) => void }) {
  if (!offer) return null
  return (
    <div className="flex items-center gap-2">
      <Checkbox id="outcome-quote" checked={checked} disabled={disabled} onCheckedChange={(value) => onCheckedChange(value === true)} />
      <Label htmlFor="outcome-quote" className="font-normal">{offer.label}</Label>
    </div>
  )
}

/** Said instead of the option while the bid's quote isn't known, so its absence is never silent. */
export function OutcomeQuoteNote({ state }: { state: BidQuotesState }) {
  if (state === "loading") return <p className="text-sm text-muted-foreground">{"Checking this bid’s quote…"}</p>
  if (state === "error") {
    return <p className="text-sm text-muted-foreground">{"This bid’s quote could not be checked, so it won’t change. You can update it from the quote afterwards."}</p>
  }
  return null
}

/** The outcome dialog's quote option for one bid, read from the board's quote chips. */
export function OutcomeQuoteField({
  bidId,
  outcome,
  checked,
  disabled,
  onCheckedChange,
  onOffer
}: {
  bidId: string
  outcome: BidOutcome | null
  checked: boolean
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
  onOffer: (offer: Offer) => void
}) {
  const quote = useBidQuote(bidId)
  const state = useBidQuotesState()
  const offer = useMemo(() => outcomeQuoteOffer(outcome, quote), [outcome, quote])
  // The dialog acts on the offer it shows. onOffer is a state setter, so stable.
  useEffect(() => onOffer(offer), [offer, onOffer])
  if (outcome && (state === "loading" || state === "error")) return <OutcomeQuoteNote state={state} />
  return <OutcomeQuoteOption offer={offer} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
}
