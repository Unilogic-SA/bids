"use client"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { IconBriefcase, IconCheck, IconLink, IconUnlink, IconUserPlus } from "@tabler/icons-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { deleteQuoteClient, saveQuoteClient } from "@/lib/quotes/actions"
import { formatPercent, formatQuantity, formatRands, parseRandsToCents, priceLine, type PricingRules } from "@/lib/quotes/pricing"
import { parsePastedLines, priceToTarget } from "@/lib/quotes/tools"
import type { QuoteBidLink, QuoteClient, QuoteLine } from "@/lib/quotes/types"
import { cn } from "@/lib/utils"

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Client name with saved-client suggestions underneath, and a button that
 * saves (or updates) the client typed here for next time.
 */
export function ClientPicker({
  companyId,
  clients,
  value,
  onPick,
  onSaved
}: {
  companyId: string
  clients: QuoteClient[]
  value: { name: string; email: string; address: string }
  onPick: (client: QuoteClient) => void
  onSaved: (client: QuoteClient) => void
}) {
  const [saving, setSaving] = useState(false)
  const name = value.name.trim()
  const match = clients.find((client) => same(client.name, name))
  const suggestions = useMemo(() => {
    if (!name || match) return []
    const query = name.toLowerCase()
    return clients.filter((client) => client.name.toLowerCase().includes(query)).slice(0, 4)
  }, [clients, name, match])
  const changed = match && (match.email !== value.email.trim() || match.address !== value.address)
  const save = async () => {
    setSaving(true)
    const result = await saveQuoteClient(companyId, { name, email: value.email.trim(), address: value.address }).catch(() => ({
      ok: false as const,
      message: "The client could not be saved. Please retry."
    }))
    setSaving(false)
    if (!result.ok) return void toast.error(result.message)
    onSaved(result.client)
    toast.success(match ? `${result.client.name} updated` : `${result.client.name} saved to your clients`)
  }
  return (
    <div className="flex min-h-6 flex-wrap items-center gap-1.5">
      {suggestions.map((client) => (
        <Button key={client.id} type="button" size="sm" variant="secondary" className="h-7 max-w-full" onClick={() => onPick(client)}>
          <span className="truncate">{client.name}</span>
        </Button>
      ))}
      {name && (!match || changed) ? (
        <Button type="button" size="sm" variant="ghost" className="h-7 text-muted-foreground" onClick={save} disabled={saving}>
          {saving ? <Spinner /> : <IconUserPlus />}
          {match ? "Update saved client" : "Save client"}
        </Button>
      ) : match ? (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <IconCheck className="size-3.5" />
          Saved client
        </span>
      ) : null}
    </div>
  )
}

/** The bid this quote is for, with a picker to link, change or unlink it. */
export function BidLink({
  companyId,
  bid,
  onChange
}: {
  companyId: string
  bid: QuoteBidLink | null
  onChange: (bid: QuoteBidLink | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [bids, setBids] = useState<QuoteBidLink[] | "error" | null>(null)
  const [query, setQuery] = useState("")
  useEffect(() => {
    if (!open || bids !== null) return
    const controller = new AbortController()
    fetch(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, bids: "1" })}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Bids unavailable")
        setBids(((await response.json()) as { bids: QuoteBidLink[] }).bids)
      })
      .catch(() => {
        if (!controller.signal.aborted) setBids("error")
      })
    return () => controller.abort()
  }, [open, bids, companyId])
  const shown = Array.isArray(bids)
    ? bids.filter((item) => `${item.title} ${item.tender_no ?? ""} ${item.buyer_name ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 30)
    : []
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <IconBriefcase className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {bid ? (
        <Link href={`/workspace?bid=${bid.id}`} className="min-w-0 truncate underline-offset-4 hover:underline" title={bid.title}>
          For bid: {bid.tender_no && bid.tender_no !== bid.title ? `${bid.tender_no} – ` : ""}
          {bid.title}
        </Link>
      ) : (
        <span className="text-muted-foreground">Not linked to a bid</span>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" size="sm" variant="ghost" className="h-7 shrink-0">
            <IconLink />
            {bid ? "Change" : "Link to a bid"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] space-y-2 p-2">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your bids" aria-label="Search your bids" className="h-8" autoFocus />
          <div className="max-h-64 overflow-y-auto" role="listbox" aria-label="Bids">
            {bids === null ? (
              <p className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground"><Spinner /> Loading bids…</p>
            ) : bids === "error" ? (
              <p className="px-2 py-3 text-xs text-destructive">Bids could not be loaded.</p>
            ) : shown.length ? (
              shown.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={item.id === bid?.id}
                  className={cn("w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted", item.id === bid?.id && "bg-muted")}
                  onClick={() => {
                    onChange(item)
                    setOpen(false)
                  }}
                >
                  <span className="line-clamp-2 font-medium">{item.title}</span>
                  <span className="block truncate text-muted-foreground">{[item.tender_no, item.buyer_name].filter(Boolean).join(" · ")}</span>
                </button>
              ))
            ) : (
              <p className="px-2 py-3 text-xs text-muted-foreground">{bids.length ? "No bids match." : "No active bids in this workspace. Save a tender from Discover first."}</p>
            )}
          </div>
          {bid ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              onClick={() => {
                onChange(null)
                setOpen(false)
              }}
            >
              <IconUnlink />
              Unlink from this bid
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>
    </div>
  )
}

/** Paste rows from a spreadsheet as new lines, priced by tier. Opened from the Pricing menu. */
export function PasteLines({ rules, room, open, onOpenChange, onAdd }: { rules: PricingRules; room: number; open: boolean; onOpenChange: (open: boolean) => void; onAdd: (lines: QuoteLine[]) => void }) {
  const [text, setText] = useState("")
  const parsed = useMemo(() => parsePastedLines(text), [text])
  const count = Math.min(parsed.lines.length, room)
  const close = () => {
    onOpenChange(false)
    setText("")
  }
  const add = () => {
    onAdd(
      parsed.lines.slice(0, room).map((line) =>
        priceLine({ id: crypto.randomUUID(), ...line, unit_price_cents: 0, markup_percent: null, pricing: "tier" }, rules)
      )
    )
    close()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Paste lines from a spreadsheet</DialogTitle>
          <DialogDescription>
            Copy rows from Excel or Google Sheets and paste them here. Columns are read as Item, Description, Quantity, Unit cost, or by a header row. Each line is priced by your tiers.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label="Rows to paste"
          rows={parsed.lines.length ? 4 : 8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={"Dell Latitude 5450\t16GB RAM, 512GB SSD\t12\t10 400,00\nCourier\t\t1\t450"}
          className="font-mono text-xs"
        />
        {parsed.lines.length ? (
          <div className="max-h-56 overflow-auto rounded-md border">
            <table className="w-full text-xs">
              <caption className="sr-only">Lines that will be added</caption>
              <thead className="sticky top-0 bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-left font-normal">Item</th>
                  <th scope="col" className="px-2 py-1.5 text-right font-normal">Qty</th>
                  <th scope="col" className="px-2 py-1.5 text-right font-normal">Unit cost</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {parsed.lines.slice(0, room).map((line, index) => (
                  <tr key={index}>
                    <td className="px-2 py-1.5">
                      <span className="font-medium">{line.item}</span>
                      {line.description ? <span className="block truncate text-muted-foreground">{line.description}</span> : null}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{formatQuantity(line.quantity)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{formatRands(line.unit_cost_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground" role="status">
          {text.trim()
            ? `${parsed.lines.length} ${parsed.lines.length === 1 ? "line" : "lines"} found${parsed.skipped.length ? `; row ${parsed.skipped.join(", ")} could not be read (needs an item, and a number for quantity and cost)` : ""}.${parsed.lines.length > room ? ` Only ${room} fit on this quote.` : ""}`
            : "Nothing pasted yet."}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button onClick={add} disabled={!count}>Add {count || ""} {count === 1 ? "line" : "lines"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Type the total the client will accept; one markup is spread over costed lines. Opened from the Pricing menu. */
export function TargetTotal({ lines, rules, open, onOpenChange, onApply }: { lines: QuoteLine[]; rules: PricingRules; open: boolean; onOpenChange: (open: boolean) => void; onApply: (lines: QuoteLine[]) => void }) {
  const [value, setValue] = useState("")
  const target = parseRandsToCents(value)
  const result = target ? priceToTarget(lines, target, rules) : null
  const close = () => {
    onOpenChange(false)
    setValue("")
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!result) return
            onApply(result.lines)
            close()
          }}
        >
          <DialogHeader>
            <DialogTitle>Price to a target total</DialogTitle>
            <DialogDescription>Every line with a cost gets the same markup. Lines without a cost keep their price.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="target-total">Selling price the client will accept (ex VAT)</Label>
            <Input id="target-total" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} placeholder="R 0,00" className="h-10 text-right tabular-nums sm:h-8" autoFocus />
            <p className="text-xs text-muted-foreground" role="status">
              {!value.trim()
                ? "Type an amount to see the markup it needs."
                : !result
                  ? "Enter an amount above what the lines without a cost already add up to."
                  : `${formatPercent(result.percent, 2)} markup on every costed line gives ${formatRands(result.subtotalCents)}${result.subtotalCents !== target ? ", the closest rounding allows" : ""}.${result.percent < 0 ? " That is below cost." : ""}`}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={!result}>Apply to lines</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Saved clients in settings: everyone in the workspace can add and remove them. */
export function SavedClients({ companyId, clients, onChange }: { companyId: string; clients: QuoteClient[]; onChange: (clients: QuoteClient[]) => void }) {
  const [draft, setDraft] = useState({ name: "", email: "", address: "" })
  const [busy, setBusy] = useState<string | null>(null)
  const sorted = (list: QuoteClient[]) => [...list].sort((a, b) => a.name.localeCompare(b.name))
  const add = async () => {
    if (!draft.name.trim() || busy) return
    setBusy("add")
    const result = await saveQuoteClient(companyId, draft).catch(() => ({ ok: false as const, message: "The client could not be saved. Please retry." }))
    setBusy(null)
    if (!result.ok) return void toast.error(result.message)
    onChange(sorted([...clients.filter((item) => item.id !== result.client.id), result.client]))
    setDraft({ name: "", email: "", address: "" })
    toast.success(`${result.client.name} saved`)
  }
  const remove = async (client: QuoteClient) => {
    setBusy(client.id)
    const result = await deleteQuoteClient(companyId, client.id).catch(() => ({ ok: false, message: "The client could not be removed. Please retry." }))
    setBusy(null)
    if (!result.ok) return void toast.error(result.message || "The client could not be removed.")
    onChange(clients.filter((item) => item.id !== client.id))
  }
  return (
    <div className="space-y-4">
      {clients.length ? (
        <ul className="divide-y rounded-md border">
          {clients.map((client) => (
            <li key={client.id} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{client.name}</p>
                <p className="text-xs text-muted-foreground wrap-anywhere">{[client.email, client.address.split(/\r?\n/).filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "No email or address"}</p>
              </div>
              <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => remove(client)} disabled={busy !== null} aria-label={`Remove ${client.name}`}>
                {busy === client.id ? <Spinner /> : null}
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No saved clients yet. Save one from a quote, or add one here.</p>
      )}
      <div className="grid gap-3 rounded-md border border-dashed p-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="new-client-name">Client name</Label>
          <Input id="new-client-name" value={draft.name} maxLength={200} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="h-10 sm:h-8" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="new-client-email">Email</Label>
          <Input id="new-client-email" type="email" value={draft.email} maxLength={254} onChange={(event) => setDraft({ ...draft, email: event.target.value })} className="h-10 sm:h-8" />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="new-client-address">Address</Label>
          <Textarea id="new-client-address" rows={3} value={draft.address} maxLength={1000} onChange={(event) => setDraft({ ...draft, address: event.target.value })} placeholder="One line per row" />
        </div>
        <div className="sm:col-span-2">
          <Button type="button" size="sm" variant="outline" onClick={add} disabled={!draft.name.trim() || busy !== null}>
            {busy === "add" ? <Spinner /> : <IconUserPlus />}
            Add client
          </Button>
        </div>
      </div>
    </div>
  )
}
