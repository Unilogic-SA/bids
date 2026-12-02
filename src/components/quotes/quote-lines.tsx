"use client"
import { useState } from "react"
import { IconArrowDown, IconArrowUp, IconCopy, IconDots, IconLock, IconPlus, IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  formatQuantity,
  formatRands,
  isLowMargin,
  lineAmount,
  parsePercent,
  parseQuantity,
  parseRandsToCents,
  priceLine,
  formatPercent,
  tierIndex,
  type PricingRules
} from "@/lib/quotes/pricing"
import type { QuoteLine } from "@/lib/quotes/types"
import { cn } from "@/lib/utils"
import { NumberInput } from "./number-input"

const amountText = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2).replace(".", ","))
const percentText = (value: number | null) => (value === null ? "" : String(Math.round(value * 100) / 100).replace(".", ","))
const quantityText = (value: number | null) => (value === null ? "" : formatQuantity(value))

export function newLine(rules: PricingRules): QuoteLine {
  return priceLine(
    {
      id: crypto.randomUUID(),
      item: "",
      description: "",
      quantity: 1,
      unit_cost_cents: 0,
      unit_price_cents: 0,
      markup_percent: null,
      pricing: "tier"
    },
    rules
  )
}

// Amount fits "R 100 000 000,00". Cost and markup sit together as the internal pair.
const GRID = "md:grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_6.5rem_7.5rem_8.5rem_2rem]"

export function QuoteLines({
  lines,
  rules,
  lowMarginPercent,
  readOnly = false,
  onChange
}: {
  lines: QuoteLine[]
  rules: PricingRules
  lowMarginPercent: number
  /** A sent quote: values only, no line actions. */
  readOnly?: boolean
  onChange: (lines: QuoteLine[]) => void
}) {
  const update = (id: string, patch: Partial<QuoteLine>) =>
    onChange(lines.map((line) => (line.id === id ? priceLine({ ...line, ...patch }, rules) : line)))
  const move = (index: number, by: number) => {
    const next = [...lines]
    const [line] = next.splice(index, 1)
    next.splice(index + by, 0, line)
    onChange(next)
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border">
        <div className={cn("sticky top-12 z-10 hidden gap-2 rounded-t-lg border-b bg-muted px-3 py-2 text-xs text-muted-foreground md:grid", GRID)}>
          <span>Item</span>
          <span className="text-right">Qty</span>
          <span className="-my-1 -mr-1 flex items-center justify-between gap-1 rounded-l-md bg-background/70 py-1 pl-2 pr-1" title="Internal: never printed on the PDF">
            <IconLock aria-hidden="true" className="size-3 shrink-0" />
            Unit cost
          </span>
          <span className="-my-1 -ml-1 rounded-r-md bg-background/70 py-1 pl-1 pr-0 text-right" title="Internal: never printed on the PDF">
            Markup
            <span className="sr-only"> (unit cost and markup are internal, not on the PDF)</span>
          </span>
          <span className="text-right">Unit price</span>
          <span className="text-right">Amount</span>
          <span className="sr-only">Actions</span>
        </div>
        {lines.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">Add the first line: what you are quoting, the supplier&rsquo;s unit cost and the quantity.</p>
        ) : null}
        <ol className="divide-y">
          {lines.map((line, index) => {
            const tier = tierIndex(line.unit_cost_cents, rules.markup_tiers)
            const low = isLowMargin(line, lowMarginPercent)
            const label = line.item.trim() || `line ${index + 1}`
            return (
              <li key={line.id} className={cn("grid grid-cols-2 gap-x-3 gap-y-2 px-3 py-3 md:items-start md:gap-x-2", GRID)} aria-label={`Line ${index + 1}`}>
                <ItemCell line={line} label={label} readOnly={readOnly} onChange={(patch) => update(line.id, patch)} />
                <Field label="Qty">
                  <NumberInput
                    aria-label={`Quantity for ${label}`}
                    value={line.quantity}
                    format={quantityText}
                    parse={parseQuantity}
                    onCommit={(quantity) => update(line.id, { quantity })}
                  />
                </Field>
                <Field label="Unit cost" internal>
                  <NumberInput
                    aria-label={`Supplier unit cost for ${label}, not printed`}
                    prefix="R"
                    value={line.unit_cost_cents}
                    format={amountText}
                    parse={parseRandsToCents}
                    onCommit={(cents) => update(line.id, { unit_cost_cents: cents })}
                    inputClassName="bg-muted/40"
                  />
                </Field>
                <Field label="Markup" internal>
                  <NumberInput
                    aria-label={`Markup for ${label}, not printed`}
                    suffix="%"
                    value={line.markup_percent}
                    format={percentText}
                    parse={parsePercent}
                    onCommit={(percent) => update(line.id, { pricing: "markup", markup_percent: percent })}
                    inputClassName="bg-muted/40"
                  />
                  <p className="flex flex-wrap items-center justify-end gap-x-1 text-right text-xs text-muted-foreground">
                    {line.pricing === "tier" ? (
                      <span title="Markup from your tiers in Quote settings">Tier {tier + 1} · {formatPercent(rules.markup_tiers[tier]?.percent ?? null)}</span>
                    ) : (
                      <>
                        <span>{line.pricing === "markup" ? "Manual" : "From price"}</span>
                        {readOnly ? null : (
                          <button
                            type="button"
                            className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-chart-1"
                            onClick={() => update(line.id, { pricing: "tier" })}
                          >
                            Reset<span className="sr-only"> {label} to the tier markup</span>
                          </button>
                        )}
                      </>
                    )}
                  </p>
                </Field>
                <Field label="Unit price">
                  <NumberInput
                    aria-label={`Unit price for ${label}`}
                    prefix="R"
                    value={line.unit_price_cents}
                    format={amountText}
                    parse={parseRandsToCents}
                    onCommit={(cents) => update(line.id, { pricing: "price", unit_price_cents: cents })}
                  />
                  {low ? <p className="text-right text-xs font-medium text-warning">Low margin</p> : null}
                  {!readOnly && line.unit_cost_cents === 0 && line.unit_price_cents > 0 ? <p className="text-right text-xs text-muted-foreground">No cost entered</p> : null}
                </Field>
                <Field label="Amount">
                  <p className="flex h-9 items-center justify-end whitespace-nowrap text-sm font-medium tabular-nums sm:h-8">{formatRands(lineAmount(line.quantity, line.unit_price_cents))}</p>
                </Field>
                <div className={cn("flex items-end justify-end md:items-start", readOnly && "invisible")}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Actions for ${label}`}>
                        <IconDots />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem disabled={index === 0} onSelect={() => move(index, -1)}>
                        <IconArrowUp />
                        Move up
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={index === lines.length - 1} onSelect={() => move(index, 1)}>
                        <IconArrowDown />
                        Move down
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={lines.length >= 100}
                        onSelect={() => onChange([...lines.slice(0, index + 1), { ...line, id: crypto.randomUUID() }, ...lines.slice(index + 1)])}
                      >
                        <IconCopy />
                        Duplicate line
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => onChange(lines.filter((item) => item.id !== line.id))}>
                        <IconTrash />
                        Delete line
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      {readOnly ? null : (
        <Button type="button" size="sm" variant="outline" disabled={lines.length >= 100} onClick={() => onChange([...lines, newLine(rules)])}>
          <IconPlus />
          Add line
        </Button>
      )}
    </div>
  )
}

/** Item name, with the printed description and the internal supplier note shown on demand. */
function ItemCell({ line, label, readOnly, onChange }: { line: QuoteLine; label: string; readOnly: boolean; onChange: (patch: Partial<QuoteLine>) => void }) {
  const [showDescription, setShowDescription] = useState(false)
  const [showSupplier, setShowSupplier] = useState(false)
  const description = showDescription || line.description.length > 0
  const supplier = showSupplier || Boolean(line.supplier)
  const unnamed = !readOnly && !line.item.trim() && (line.unit_cost_cents > 0 || line.unit_price_cents > 0)
  return (
    <div className="col-span-2 grid content-start gap-1.5 md:col-span-1">
      <Input
        aria-label={`Item for ${label}`}
        aria-invalid={unnamed || undefined}
        placeholder="Item"
        value={line.item}
        maxLength={300}
        onChange={(event) => onChange({ item: event.target.value })}
        className="h-9 font-medium sm:h-8"
      />
      {unnamed ? <p className="text-xs text-destructive">Name this line. It prints on the quote.</p> : null}
      {description ? (
        <Textarea
          aria-label={`Description for ${label}`}
          placeholder="Description, printed under the item"
          value={line.description}
          maxLength={2000}
          rows={1}
          autoFocus={showDescription && !line.description}
          onChange={(event) => onChange({ description: event.target.value })}
          className="min-h-8 text-xs"
        />
      ) : null}
      {supplier ? (
        <div className="relative">
          <IconLock aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={`Supplier for ${label}, not printed`}
            placeholder="Supplier and reference (internal)"
            value={line.supplier ?? ""}
            maxLength={200}
            autoFocus={showSupplier && !line.supplier}
            onChange={(event) => onChange({ supplier: event.target.value || undefined })}
            className="h-8 bg-muted/40 pl-6 text-xs sm:h-7"
          />
        </div>
      ) : null}
      {readOnly || (description && supplier) ? null : (
        <div className="flex flex-wrap gap-x-3">
          {description ? null : (
            <Button type="button" variant="link" size="sm" className="h-7 px-0 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowDescription(true)}>
              <IconPlus />
              Description
            </Button>
          )}
          {supplier ? null : (
            <Button type="button" variant="link" size="sm" className="h-7 px-0 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowSupplier(true)}>
              <IconPlus />
              Supplier note
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function Field({ label, internal = false, children }: { label: string; internal?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className="flex items-center gap-1 text-xs text-muted-foreground md:sr-only">
        {internal ? <IconLock aria-hidden="true" className="size-3" /> : null}
        {label}
        {internal ? <span className="sr-only"> (internal, not printed)</span> : null}
      </span>
      {children}
    </div>
  )
}
