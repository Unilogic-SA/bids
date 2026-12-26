"use client"
import { useEffect, useRef, useState } from "react"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { IconArrowDown, IconArrowUp, IconCopy, IconDots, IconLock, IconPlus, IconTrash } from "@tabler/icons-react"
import { SectionEmpty } from "@/components/empty-state"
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
import { lineRowSummary } from "@/lib/quotes/presentation"
import type { QuoteLine } from "@/lib/quotes/types"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { NumberInput } from "./number-input"

/** "15 000,00": as in the totals, without the R the field already shows. */
const amountText = (cents: number | null) => (cents === null ? "" : formatRands(cents).replace("R ", ""))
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

/** A locked quote's inputs read as plain values. */
export const READ_ONLY =
  "m-0 min-w-0 border-0 p-0 [&_:is(input,textarea):disabled]:cursor-default [&_:is(input,textarea):disabled]:bg-transparent [&_:is(input,textarea):disabled]:opacity-100"

/**
 * The lines switch on the card's own width, not the screen's: below 50rem the
 * table's fixed columns (41rem with gaps) leave the item too little room (a
 * tablet, or a laptop with the sidebar open), so lines show as rows that open
 * in a dialog, or a drawer on phones. The widest editor gives the card 53.5rem, so desktops with room
 * get the table.
 */
const TABLE_MIN_WIDTH = 50 * 16

// Amount fits "R 100 000 000,00". Cost and markup sit together as the internal pair.
// The item takes whatever width is left.
const GRID = "grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_6.5rem_7.5rem_8.5rem_2rem]"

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
  const phone = useIsMobile()
  const [openId, setOpenId] = useState<string | null>(null)
  const container = useRef<HTMLDivElement>(null)
  // A line added in the table gets focus once it has rendered.
  const focusId = useRef<string | null>(null)
  useEffect(() => {
    if (!focusId.current) return
    container.current?.querySelector<HTMLInputElement>(`[data-line-item="${focusId.current}"]`)?.focus()
    focusId.current = null
  }, [lines])
  const update = (id: string, patch: Partial<QuoteLine>) =>
    onChange(lines.map((line) => (line.id === id ? priceLine({ ...line, ...patch }, rules) : line)))
  const move = (index: number, by: number) => {
    const next = [...lines]
    const [line] = next.splice(index, 1)
    next.splice(index + by, 0, line)
    onChange(next)
  }
  const duplicate = (index: number) => {
    const copy = { ...lines[index], id: crypto.randomUUID() }
    onChange([...lines.slice(0, index + 1), copy, ...lines.slice(index + 1)])
    return copy
  }
  const remove = (id: string) => onChange(lines.filter((item) => item.id !== id))
  const add = () => {
    const line = newLine(rules)
    onChange([...lines, line])
    // As rows, the new line opens straight in its editor; in the table, its Item field takes focus.
    if ((container.current?.offsetWidth ?? 0) < TABLE_MIN_WIDTH) setOpenId(line.id)
    else focusId.current = line.id
  }
  const openIndex = lines.findIndex((line) => line.id === openId)
  const openLine = openIndex === -1 ? null : lines[openIndex]
  // The editor keeps showing the last line while it slides away, so it closes
  // whole instead of emptying mid-animation.
  const [shown, setShown] = useState<{ line: QuoteLine; index: number } | null>(null)
  if (openLine && (shown?.line !== openLine || shown.index !== openIndex)) setShown({ line: openLine, index: openIndex })
  const editorLine = openLine ?? shown?.line ?? null
  const editorIndex = openLine ? openIndex : (shown?.index ?? 0)
  const empty = <SectionEmpty className="px-3 py-3">No lines yet. Add what you are quoting, the supplier’s unit cost and the quantity.</SectionEmpty>

  const onEditorOpenChange = (open: boolean) => {
    if (!open) setOpenId(null)
  }
  const editor = editorLine ? (
    <LineEditorBody
      surface={phone ? "drawer" : "dialog"}
      line={editorLine}
      index={editorIndex}
      count={lines.length}
      rules={rules}
      lowMarginPercent={lowMarginPercent}
      readOnly={readOnly}
      update={(patch) => {
        if (openLine) update(openLine.id, patch)
      }}
      onMove={(by) => {
        if (openLine) move(openIndex, by)
      }}
      onDuplicate={() => {
        if (openLine) setOpenId(duplicate(openIndex).id)
      }}
      onDelete={() => {
        if (!openLine) return
        setOpenId(null)
        remove(openLine.id)
      }}
    />
  ) : null

  return (
    <div ref={container} className="@container/lines space-y-3">
      {/* Narrow card: one tappable row per line; its fields open in a dialog (a drawer on phones). */}
      <div className="rounded-lg border @min-[50rem]/lines:hidden">
        {lines.length === 0 ? empty : null}
        <ol className="divide-y">
          {lines.map((line, index) => {
            const row = lineRowSummary(line, lowMarginPercent)
            return (
              <li key={line.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto w-full cursor-pointer items-start justify-between gap-3 rounded-none px-3 py-3 text-left font-normal whitespace-normal max-md:h-auto"
                  aria-label={`Line ${index + 1}: ${row.name}, ${row.amount}. ${readOnly ? "View" : "Edit"} line`}
                  aria-haspopup="dialog"
                  onClick={() => setOpenId(line.id)}
                >
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm", row.unnamed ? "text-muted-foreground" : "font-medium")}>{row.name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">{row.detail}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block whitespace-nowrap text-sm font-medium tabular-nums">{row.amount}</span>
                    {row.low ? <span className="block text-xs font-medium text-warning">Low margin</span> : null}
                  </span>
                </Button>
              </li>
            )
          })}
        </ol>
      </div>
      <fieldset disabled={readOnly} className={cn(READ_ONLY, "hidden @min-[50rem]/lines:block")}>
      <div className="rounded-lg border">
        <div className={cn("sticky top-14 z-10 grid gap-2 rounded-t-lg border-b bg-card px-3 py-2 text-xs text-muted-foreground", GRID)}>
          <span>Item</span>
          <span className="text-right">Qty</span>
          <span className="flex items-center justify-end gap-1" title="Internal: never printed on the PDF">
            <IconLock aria-hidden="true" className="size-3 shrink-0" />
            Unit cost
          </span>
          <span className="flex items-center justify-end gap-1 text-right" title="Internal: never printed on the PDF">
            <IconLock aria-hidden="true" className="size-3 shrink-0" />
            Markup
            <span className="sr-only"> (unit cost and markup are internal, not on the PDF)</span>
          </span>
          <span className="text-right">Unit price</span>
          <span className="text-right">Amount</span>
          <span className="sr-only">Actions</span>
        </div>
        {lines.length === 0 ? empty : null}
        <ol className="divide-y">
          {lines.map((line, index) => {
            const label = line.item.trim() || `line ${index + 1}`
            return (
              <li key={line.id} className={cn("grid items-start gap-x-2 gap-y-2 px-3 py-3", GRID)} aria-label={`Line ${index + 1}`}>
                <LineFields layout="row" line={line} label={label} rules={rules} lowMarginPercent={lowMarginPercent} readOnly={readOnly} update={(patch) => update(line.id, patch)} />
                <div className={cn("flex items-start justify-end", readOnly && "invisible")}>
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
                      <DropdownMenuItem disabled={lines.length >= 100} onSelect={() => duplicate(index)}>
                        <IconCopy />
                        Duplicate line
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => remove(line.id)}>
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
      </fieldset>
      {readOnly ? null : (
        <Button type="button" disabled={lines.length >= 100} onClick={add}>
          <IconPlus />
          Add line
        </Button>
      )}
      {phone ? (
        <Drawer open={openLine !== null} onOpenChange={onEditorOpenChange}>
          <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[90dvh] short:overflow-y-auto [&_button:not(:disabled)]:cursor-pointer">{editor}</DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={openLine !== null} onOpenChange={onEditorOpenChange}>
          <DialogContent className="sm:max-w-md">{editor}</DialogContent>
        </Dialog>
      )}
    </div>
  )
}

/** One line's fields in a single column (flex, so the item cell's grid span can't add a column), with its actions at the bottom. */
export function LineEditorBody({
  surface,
  line,
  index,
  count,
  rules,
  lowMarginPercent,
  readOnly,
  update,
  onMove,
  onDuplicate,
  onDelete
}: {
  /** What it sits in: a drawer on phones, a dialog from tablets up. */
  surface: "drawer" | "dialog"
  line: QuoteLine
  index: number
  count: number
  rules: PricingRules
  lowMarginPercent: number
  readOnly: boolean
  update: (patch: Partial<QuoteLine>) => void
  onMove: (by: number) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const label = line.item.trim() || `line ${index + 1}`
  const title = `Line ${index + 1}`
  const description = readOnly ? "This quote is locked, so its lines can’t change." : "Changes save automatically."
  const fields = (
    <LineFields layout="stack" line={line} label={label} rules={rules} lowMarginPercent={lowMarginPercent} readOnly={readOnly} update={update} />
  )
  const actions = readOnly ? null : (
    <>
      <Button type="button" variant="outline" disabled={index === 0} onClick={() => onMove(-1)}>
        <IconArrowUp />
        Move up
      </Button>
      <Button type="button" variant="outline" disabled={index === count - 1} onClick={() => onMove(1)}>
        <IconArrowDown />
        Move down
      </Button>
      <Button type="button" variant="outline" disabled={count >= 100} onClick={onDuplicate}>
        <IconCopy />
        Duplicate line
      </Button>
      <Button type="button" variant="outline" className="text-destructive hover:text-destructive" onClick={onDelete}>
        <IconTrash />
        Delete line
      </Button>
    </>
  )
  if (surface === "dialog")
    return (
      <>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <fieldset disabled={readOnly} className={cn(READ_ONLY, "flex flex-col gap-4")}>
          {fields}
        </fieldset>
        {actions ? <div className="grid grid-cols-2 gap-2">{actions}</div> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button">Done</Button>
          </DialogClose>
        </DialogFooter>
      </>
    )
  return (
    <>
      <DrawerHeader className="text-left">
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription>{description}</DrawerDescription>
      </DrawerHeader>
      {/* A fieldset doesn't scroll itself, so this does. The actions scroll along, which leaves the fields more room above the keyboard. */}
      <div className="min-h-0 overflow-y-auto overscroll-contain short:shrink-0 short:overflow-visible">
        <fieldset disabled={readOnly} className={cn(READ_ONLY, "flex flex-col gap-4 px-4 pb-4")}>
          {fields}
        </fieldset>
        {actions ? <div className="grid grid-cols-2 gap-2 border-t px-4 pt-3">{actions}</div> : null}
      </div>
      <DrawerClose asChild>
        <Button type="button" className="mx-4 mb-4 mt-3">
          Done
        </Button>
      </DrawerClose>
    </>
  )
}

/** The cells of one line: a table row (labels for screen readers only), or the line editor's column. */
function LineFields({
  layout,
  line,
  label,
  rules,
  lowMarginPercent,
  readOnly,
  update
}: {
  layout: "row" | "stack"
  line: QuoteLine
  label: string
  rules: PricingRules
  lowMarginPercent: number
  readOnly: boolean
  update: (patch: Partial<QuoteLine>) => void
}) {
  const row = layout === "row"
  const tier = tierIndex(line.unit_cost_cents, rules.markup_tiers)
  const low = isLowMargin(line, lowMarginPercent)
  return (
    <>
      <ItemCell line={line} label={label} readOnly={readOnly} onChange={update} />
      <LineField hiddenLabel={row} label="Qty">
        <NumberInput
          aria-label={`Quantity for ${label}`}
          value={line.quantity}
          format={quantityText}
          parse={parseQuantity}
          onCommit={(quantity) => update({ quantity })}
        />
      </LineField>
      <LineField hiddenLabel={row} label="Unit cost" internal>
        <NumberInput
          aria-label={`Supplier unit cost for ${label}, not printed`}
          prefix="R"
          value={line.unit_cost_cents}
          format={amountText}
          parse={parseRandsToCents}
          onCommit={(cents) => update({ unit_cost_cents: cents })}
          inputClassName="bg-muted/40"
        />
      </LineField>
      <LineField hiddenLabel={row} label="Markup" internal>
        <NumberInput
          aria-label={`Markup for ${label}, not printed`}
          suffix="%"
          value={line.markup_percent}
          format={percentText}
          parse={parsePercent}
          onCommit={(percent) => update({ pricing: "markup", markup_percent: percent })}
          inputClassName="bg-muted/40"
        />
        <p className="flex flex-wrap items-center justify-end gap-x-1 text-right text-xs text-muted-foreground">
          {line.pricing === "tier" ? (
            <span title="Markup from your tiers in Quote settings">Tier {tier + 1} · {formatPercent(rules.markup_tiers[tier]?.percent ?? null)}</span>
          ) : (
            <>
              <span>{line.pricing === "markup" ? "Manual" : "From price"}</span>
              {readOnly ? null : (
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0 text-xs max-md:h-auto"
                  onClick={() => update({ pricing: "tier" })}
                >
                  Reset<span className="sr-only"> {label} to the tier markup</span>
                </Button>
              )}
            </>
          )}
        </p>
      </LineField>
      <LineField hiddenLabel={row} label="Unit price">
        <NumberInput
          aria-label={`Unit price for ${label}`}
          prefix="R"
          value={line.unit_price_cents}
          format={amountText}
          parse={parseRandsToCents}
          onCommit={(cents) => update({ pricing: "price", unit_price_cents: cents })}
        />
        {low ? <p className="text-right text-xs font-medium text-warning">Low margin</p> : null}
        {!readOnly && line.unit_cost_cents === 0 && line.unit_price_cents > 0 ? <p className="text-right text-xs text-muted-foreground">No cost entered</p> : null}
      </LineField>
      <LineField hiddenLabel={row} label="Amount">
        <p className="flex h-(--control) items-center justify-end whitespace-nowrap text-sm font-medium tabular-nums">{formatRands(lineAmount(line.quantity, line.unit_price_cents))}</p>
      </LineField>
    </>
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
    <div className="grid min-w-0 content-start gap-1.5">
      <Input
        data-line-item={line.id}
        aria-label={`Item for ${label}`}
        aria-invalid={unnamed || undefined}
        placeholder="Item"
        value={line.item}
        maxLength={300}
        onChange={(event) => onChange({ item: event.target.value })}
        className="font-medium"
      />
      {unnamed ? <p className="text-sm text-destructive">Name this line. It prints on the quote.</p> : null}
      {description ? (
        <Textarea
          aria-label={`Description for ${label}`}
          placeholder="Description, printed under the item"
          value={line.description}
          maxLength={2000}
          rows={1}
          autoFocus={showDescription && !line.description}
          onChange={(event) => onChange({ description: event.target.value })}
          className="min-h-(--control) text-xs"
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
            className="bg-muted/40 pl-6 text-xs"
          />
        </div>
      ) : null}
      {readOnly || (description && supplier) ? null : (
        <div className="flex flex-wrap gap-1">
          {description ? null : (
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setShowDescription(true)}>
              <IconPlus data-icon="inline-start" />
              Description
            </Button>
          )}
          {supplier ? null : (
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setShowSupplier(true)}>
              <IconPlus data-icon="inline-start" />
              Supplier note
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function LineField({ label, internal = false, hiddenLabel, children }: { label: string; internal?: boolean; hiddenLabel: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("grid min-w-0 content-start", hiddenLabel ? "gap-1" : "gap-1.5")}>
      <span className={cn("flex items-center gap-1 text-sm leading-none font-medium", hiddenLabel && "sr-only")}>
        {internal ? <IconLock aria-hidden="true" className="size-3 text-muted-foreground" /> : null}
        {label}
        {internal ? <span className="sr-only"> (internal, not printed)</span> : null}
      </span>
      {children}
    </div>
  )
}
