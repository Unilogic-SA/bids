"use client"
import { IconArrowBackUp, IconArrowDown, IconArrowUp, IconCopy, IconDots, IconPlus, IconTrash } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  formatQuantity,
  formatRands,
  isLowMargin,
  lineAmount,
  parsePercent,
  parseQuantity,
  parseRandsToCents,
  priceLine,
  tierIndex,
  tierLabel,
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

const GRID = "md:grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_7rem_7.5rem_7rem_2rem]"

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
      <div className="overflow-hidden rounded-lg border">
        <div className={cn("hidden gap-2 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground md:grid", GRID)}>
          <span>Item</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Unit cost</span>
          <span className="text-right">Markup</span>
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
                <div className="col-span-2 grid gap-1.5 md:col-span-1">
                  <Input
                    aria-label={`Item for ${label}`}
                    placeholder="Item"
                    value={line.item}
                    maxLength={300}
                    onChange={(event) => update(line.id, { item: event.target.value })}
                    className="h-9 font-medium sm:h-8"
                  />
                  <Textarea
                    aria-label={`Description for ${label}`}
                    placeholder="Description (optional, prints under the item)"
                    value={line.description}
                    maxLength={2000}
                    rows={1}
                    onChange={(event) => update(line.id, { description: event.target.value })}
                    className="min-h-8 text-xs"
                  />
                  <Input
                    aria-label={`Supplier for ${label}, not printed`}
                    placeholder="Supplier and reference (internal)"
                    value={line.supplier ?? ""}
                    maxLength={200}
                    onChange={(event) => update(line.id, { supplier: event.target.value || undefined })}
                    className="h-8 bg-muted/40 text-xs sm:h-7"
                  />
                </div>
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
                  <div className="flex items-center justify-end gap-1">
                    {line.pricing === "tier" ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="outline" tabIndex={0}>Tier</Badge>
                        </TooltipTrigger>
                        <TooltipContent>{tierLabel(rules.markup_tiers, tier)}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <>
                        <Badge variant="secondary">{line.pricing === "markup" ? "Manual" : "From price"}</Badge>
                        {readOnly ? null : <Tooltip>
                          <TooltipTrigger asChild>
                            <Button type="button" size="icon-xs" variant="ghost" aria-label={`Use the tier markup for ${label}`} onClick={() => update(line.id, { pricing: "tier" })}>
                              <IconArrowBackUp />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Use the tier markup</TooltipContent>
                        </Tooltip>}
                      </>
                    )}
                  </div>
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
                </Field>
                <Field label="Amount">
                  <p className="flex h-9 items-center justify-end text-sm font-medium tabular-nums sm:h-8">{formatRands(lineAmount(line.quantity, line.unit_price_cents))}</p>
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

function Field({ label, internal = false, children }: { label: string; internal?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className="text-xs text-muted-foreground md:sr-only">
        {label}
        {internal ? " (internal)" : ""}
      </span>
      {children}
    </div>
  )
}
