"use client"
import { useEffect, useRef, useState } from "react"
import { IconAlertTriangle, IconPlus, IconRefresh, IconTrash, IconUpload, IconUserPlus } from "@tabler/icons-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { deleteQuoteClient, saveQuoteClient, saveQuoteProfile } from "@/lib/quotes/actions"
import { formatWholeRands, parsePercent, parseRandsToCents } from "@/lib/quotes/pricing"
import type { QuoteClient, QuoteProfile, QuoteProfileInput } from "@/lib/quotes/types"
import { fetchAgain } from "@/lib/read-again"
import { ConfirmDialog } from "@/components/account/settings/confirm-dialog"
import {
  InlineStatus,
  SaveBar,
  SettingsLink,
  SettingsPanel,
  SettingsSection,
  useReportDirty,
  type SaveStatus
} from "@/components/account/settings/settings-layout"
import { emitQuoteSettings } from "./quote-settings-events"

type TierDraft = { key: number; upTo: string; percent: string }
type Draft = {
  business_name: string
  registration_number: string
  vat_number: string
  email: string
  phone: string
  address: string
  logo_data_url: string | null
  next_number: string
  validity_days: string
  vat_registered: boolean
  vat_rate: string
  tiers: TierDraft[]
  tier_floor: boolean
  round_to_rand: boolean
  low_margin_percent: string
  payment_details: string
  default_notes: string
}

let tierKey = 0
function toDraft(profile: QuoteProfile): Draft {
  return {
    business_name: profile.business_name,
    registration_number: profile.registration_number,
    vat_number: profile.vat_number,
    email: profile.email,
    phone: profile.phone,
    address: profile.address,
    logo_data_url: profile.logo_data_url,
    next_number: String(profile.next_number),
    validity_days: String(profile.validity_days),
    vat_registered: profile.vat_registered,
    vat_rate: String(profile.vat_rate).replace(".", ","),
    tiers: profile.markup_tiers.map((tier) => ({
      key: ++tierKey,
      upTo: tier.up_to === null ? "" : String(tier.up_to / 100),
      percent: String(tier.percent).replace(".", ",")
    })),
    tier_floor: profile.tier_floor,
    round_to_rand: profile.round_to_rand,
    low_margin_percent: String(profile.low_margin_percent).replace(".", ","),
    payment_details: profile.payment_details,
    default_notes: profile.default_notes
  }
}

function fromDraft(draft: Draft): QuoteProfileInput | string {
  const nextNumber = Number(draft.next_number.replace(/\s/g, ""))
  if (!Number.isInteger(nextNumber) || nextNumber < 1 || nextNumber > 999_999_998) return "Enter a whole next quote number."
  const validity = Number(draft.validity_days)
  if (!Number.isInteger(validity) || validity < 0 || validity > 365) return "Days valid must be between 0 and 365."
  if (draft.vat_registered && !draft.vat_number.trim()) return "Add your VAT number, or untick VAT registered. Quotes that add VAT must show it."
  const vatRate = parsePercent(draft.vat_rate)
  if (vatRate === null || vatRate < 0 || vatRate > 100) return "Enter a VAT rate between 0 and 100."
  const lowMargin = parsePercent(draft.low_margin_percent)
  if (lowMargin === null || lowMargin < 0 || lowMargin > 100) return "Enter a margin warning between 0 and 100%."
  const tiers = []
  for (const [index, tier] of draft.tiers.entries()) {
    const percent = parsePercent(tier.percent)
    if (percent === null || percent < 0 || percent > 1000) return `Enter a markup for tier ${index + 1}.`
    const last = index === draft.tiers.length - 1
    const upTo = last ? null : parseRandsToCents(tier.upTo)
    if (!last && (upTo === null || upTo <= 0)) return `Enter the upper limit for tier ${index + 1}.`
    if (!last && index > 0 && upTo !== null && upTo <= (tiers[index - 1].up_to ?? 0)) return "Each tier limit must be higher than the one before."
    tiers.push({ up_to: upTo, percent })
  }
  return {
    business_name: draft.business_name.trim(),
    registration_number: draft.registration_number.trim(),
    vat_number: draft.vat_number.trim(),
    email: draft.email.trim(),
    phone: draft.phone.trim(),
    address: draft.address.trim(),
    logo_data_url: draft.logo_data_url,
    next_number: nextNumber,
    validity_days: validity,
    vat_registered: draft.vat_registered,
    vat_rate: vatRate,
    markup_tiers: tiers,
    tier_floor: draft.tier_floor,
    round_to_rand: draft.round_to_rand,
    low_margin_percent: lowMargin,
    payment_details: draft.payment_details.trim(),
    default_notes: draft.default_notes.trim()
  }
}

/** Downscale to at most 600px and re-encode, so the stored logo stays small. */
function readLogo(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error("Use a PNG or JPEG image."))
    if (file.size > 5_000_000) return reject(new Error("Use an image smaller than 5 MB."))
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, 600 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext("2d")
      if (!context) return reject(new Error("The logo could not be read."))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      let data = canvas.toDataURL("image/png")
      if (data.length > 290_000) data = canvas.toDataURL("image/jpeg", 0.85)
      if (data.length > 290_000) return reject(new Error("The logo is too detailed. Try a smaller image."))
      resolve(data)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("The logo could not be read."))
    }
    image.src = url
  })
}

function TextField({ id, label, value, onChange, description, ...props }: { id: string; label: string; value: string; onChange: (value: string) => void; description?: string } & Omit<React.ComponentProps<"input">, "onChange" | "value" | "id">) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={description ? `${id}-description` : undefined} {...props} />
      {description ? <p id={`${id}-description`} className="text-xs text-muted-foreground">{description}</p> : null}
    </div>
  )
}


type Loaded = { profile: QuoteProfile; clients: QuoteClient[] }

/** Reads the workspace's quote profile and saved clients for the settings dialog. */
function useQuoteSettingsData(companyId: string) {
  const [state, setState] = useState<Loaded | "error" | null>(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetchAgain(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, settings: "1" })}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Settings unavailable")
        const body = (await response.json()) as { profile: QuoteProfile; clients?: QuoteClient[] }
        setState({ profile: body.profile, clients: body.clients ?? [] })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error")
      })
    return () => controller.abort()
  }, [companyId, retry])
  return {
    state,
    setState,
    reload: () => {
      setState(null)
      setRetry((value) => value + 1)
    }
  }
}

function LoadState({ error, what, onRetry }: { error: boolean; what: string; onRetry: () => void }) {
  if (error)
    return (
      <Alert>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{what} could not be loaded. Check your connection and retry.</span>
          <Button size="sm" onClick={onRetry}>
            <IconRefresh />
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    )
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading {what.toLowerCase()}…
      </span>
      {[1, 2].map((value) => (
        <div key={value} className="max-w-md space-y-3" aria-hidden="true">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </div>
  )
}

const FORM = "settings-quotes-form"

/** Business details, numbering, pricing and VAT used on every quote in the workspace. */
export function QuoteSettingsPanel({ companyId, owner }: { companyId: string; owner: boolean }) {
  const { state, reload } = useQuoteSettingsData(companyId)
  const [saved, setSaved] = useState<QuoteProfile | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<SaveStatus>(null)
  const [logoError, setLogoError] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  useReportDirty("quotes", owner && dirty)

  const [seen, setSeen] = useState<QuoteProfile | null>(null)
  const loaded = state && state !== "error" ? state.profile : null
  if (loaded && loaded !== seen) {
    setSeen(loaded)
    setSaved(loaded)
    setDraft(toDraft(loaded))
    setDirty(false)
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDirty(true)
    setStatus(null)
    setDraft((current) => (current ? { ...current, [key]: value } : current))
  }
  const setTier = (key: number, patch: Partial<TierDraft>) =>
    draft && set("tiers", draft.tiers.map((tier) => (tier.key === key ? { ...tier, ...patch } : tier)))

  const save = async () => {
    if (!draft || saving) return
    const input = fromDraft(draft)
    if (typeof input === "string") {
      setStatus({ kind: "error", message: input })
      return
    }
    setSaving(true)
    const result = await saveQuoteProfile(companyId, input).catch(() => ({ ok: false as const, message: "Quote settings could not be saved. Retry." }))
    setSaving(false)
    if (!result.ok) {
      setStatus({ kind: "error", message: result.message })
      return
    }
    setSaved(result.profile)
    setDraft(toDraft(result.profile))
    setDirty(false)
    setStatus({ kind: "saved", message: "Quote settings saved" })
    emitQuoteSettings("openbids:quote-profile-saved", { companyId, profile: result.profile })
  }

  const vatMissing = Boolean(draft?.vat_registered && !draft.vat_number.trim())

  return (
    <SettingsPanel
      title="Quotes"
      description="Your business details, pricing rules and VAT, used on every quote in this workspace."
      footer={
        owner && draft ? (
          <SaveBar
            form={FORM}
            dirty={dirty}
            saving={saving}
            status={status}
            blocked={vatMissing ? "Add your VAT number, or untick VAT registered." : undefined}
            onDiscard={() => {
              if (saved) setDraft(toDraft(saved))
              setDirty(false)
              setStatus(null)
              setLogoError("")
            }}
          />
        ) : undefined
      }
    >
      {!draft ? (
        <LoadState error={state === "error"} what="Quote settings" onRetry={reload} />
      ) : (
        <form
          id={FORM}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          {!owner ? (
            <Alert className="mb-6">
              <AlertDescription>Only the workspace owner can change quote settings. You can see what prints on every quote.</AlertDescription>
            </Alert>
          ) : null}
          <fieldset disabled={!owner || saving} className="m-0 min-w-0 space-y-8 border-0 p-0">
            <SettingsSection title="Your business" description="Printed in the From block and top-right corner of every quote." labelledBy="settings-quotes-business">
              <div className="grid max-w-xl gap-4">
                <TextField id="business-name" label="Business name" value={draft.business_name} onChange={(value) => set("business_name", value)} maxLength={200} autoComplete="organization" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField id="registration-number" label="Registration number" value={draft.registration_number} onChange={(value) => set("registration_number", value)} maxLength={100} />
                  <TextField id="vat-number" label="VAT number" value={draft.vat_number} onChange={(value) => set("vat_number", value)} maxLength={50} placeholder="Leave blank if not registered" aria-invalid={vatMissing ? true : undefined} />
                  <TextField id="business-email" label="Email" type="email" value={draft.email} onChange={(value) => set("email", value)} maxLength={254} autoComplete="email" />
                  <TextField id="business-phone" label="Phone" type="tel" value={draft.phone} onChange={(value) => set("phone", value)} maxLength={50} autoComplete="tel" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="business-address">Address</Label>
                  <Textarea id="business-address" value={draft.address} onChange={(event) => set("address", event.target.value)} maxLength={1000} rows={3} placeholder="One line per row, as it should print" />
                </div>
                <div className="grid gap-2">
                  <span className="text-xs font-medium">Logo</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex size-16 items-center justify-center overflow-hidden rounded-md border bg-card">
                      {draft.logo_data_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a local data URL preview
                        <img src={draft.logo_data_url} alt="Current logo" className="max-h-full max-w-full object-contain" />
                      ) : (
                        <span className="text-xs text-muted-foreground">No logo</span>
                      )}
                    </div>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden="true"
                      onChange={async (event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ""
                        if (!file) return
                        try {
                          setLogoError("")
                          set("logo_data_url", await readLogo(file))
                        } catch (error) {
                          setLogoError(error instanceof Error ? error.message : "The logo could not be read.")
                        }
                      }}
                    />
                    <Button type="button" onClick={() => fileInput.current?.click()}>
                      <IconUpload />
                      {draft.logo_data_url ? "Replace logo" : "Upload logo"}
                    </Button>
                    {draft.logo_data_url ? (
                      <Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => set("logo_data_url", null)}>
                        Remove
                      </Button>
                    ) : null}
                  </div>
                  {logoError ? <InlineStatus status={{ kind: "error", message: logoError }} /> : (
                    <p className="text-xs text-muted-foreground">
                      PNG or JPEG. Square logos print best. This is the workspace’s logo on quotes; your own photo is set in{" "}
                      <SettingsLink to="profile">Profile</SettingsLink>.
                    </p>
                  )}
                </div>
              </div>
            </SettingsSection>

            <SettingsSection title="Numbering" description="New quotes take the next free number. Numbers already used are skipped." labelledBy="settings-quotes-numbering">
              <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                <TextField id="next-number" label="Next quote number" inputMode="numeric" value={draft.next_number} onChange={(value) => set("next_number", value)} />
                <TextField id="validity-days" label="Days a quote stays valid" inputMode="numeric" value={draft.validity_days} onChange={(value) => set("validity_days", value)} description="Quotes for a bid count from its closing date." />
              </div>
            </SettingsSection>

            <SettingsSection title="Markup tiers" description="The default markup for a line, chosen by its unit cost. You can override it on any line." labelledBy="settings-quotes-markup">
              <div className="w-full max-w-md overflow-hidden rounded-md border">
                <div className="grid grid-cols-[minmax(0,1fr)_6rem_2rem] items-center gap-2 border-b bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  <span>Unit cost up to</span>
                  <span>Markup</span>
                  <span className="sr-only">Remove</span>
                </div>
                {draft.tiers.map((tier, index) => {
                  const last = index === draft.tiers.length - 1
                  const previous = index === 0 ? null : parseRandsToCents(draft.tiers[index - 1].upTo)
                  return (
                    <div key={tier.key} className="grid grid-cols-[minmax(0,1fr)_6rem_2rem] items-center gap-2 border-b px-3 py-2 last:border-b-0">
                      {last ? (
                        <span className="text-sm text-muted-foreground">{previous ? `${formatWholeRands(previous)} and above` : "Any cost"}</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">R</span>
                          <Input aria-label={`Tier ${index + 1} upper limit in rands`} inputMode="decimal" value={tier.upTo} onChange={(event) => setTier(tier.key, { upTo: event.target.value })} className="tabular-nums" />
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Input aria-label={`Tier ${index + 1} markup percent`} inputMode="decimal" value={tier.percent} onChange={(event) => setTier(tier.key, { percent: event.target.value })} className="tabular-nums" />
                        <span className="text-sm text-muted-foreground">%</span>
                      </div>
                      {draft.tiers.length > 1 ? (
                        <Button type="button" size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Remove tier ${index + 1}`} onClick={() => set("tiers", draft.tiers.filter((item) => item.key !== tier.key))}>
                          <IconTrash />
                        </Button>
                      ) : (
                        <span />
                      )}
                    </div>
                  )
                })}
              </div>
              {draft.tiers.length < 8 ? (
                <Button
                  type="button"
                  className="w-fit"
                  onClick={() => set("tiers", [...draft.tiers.slice(0, -1), { key: ++tierKey, upTo: "", percent: draft.tiers.at(-1)?.percent || "" }, draft.tiers.at(-1) as TierDraft])}
                >
                  <IconPlus />
                  Add tier
                </Button>
              ) : null}
              <div className="flex max-w-xl items-start gap-3">
                <Checkbox id="tier-floor" checked={draft.tier_floor} onCheckedChange={(checked) => set("tier_floor", checked === true)} className="mt-0.5" />
                <div className="grid gap-1">
                  <Label htmlFor="tier-floor">No step-down at tier limits</Label>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Just above a limit, an item never sells for less than the dearest item in the tier below. Without this, a R10 000 item at 20% sells for less than a R9 999 item at 25%.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Checkbox id="round-to-rand" checked={draft.round_to_rand} onCheckedChange={(checked) => set("round_to_rand", checked === true)} className="mt-0.5" />
                <Label htmlFor="round-to-rand">Round selling prices to the nearest rand</Label>
              </div>
              <div className="max-w-56">
                <TextField id="low-margin" label="Warn when margin is below (%)" inputMode="decimal" value={draft.low_margin_percent} onChange={(value) => set("low_margin_percent", value)} />
              </div>
            </SettingsSection>

            <SettingsSection title="VAT" description="When on, new quotes add VAT to the total. You can switch it off on a single quote." labelledBy="settings-quotes-vat">
              <div className="flex items-start gap-3">
                <Checkbox id="vat-registered" checked={draft.vat_registered} onCheckedChange={(checked) => set("vat_registered", checked === true)} className="mt-0.5" />
                <Label htmlFor="vat-registered">My business is VAT registered</Label>
              </div>
              {draft.vat_registered ? (
                <div className="max-w-40">
                  <TextField id="vat-rate" label="VAT rate (%)" inputMode="decimal" value={draft.vat_rate} onChange={(value) => set("vat_rate", value)} />
                </div>
              ) : null}
              {vatMissing ? (
                <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                  <IconAlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
                  <span>
                    Add your VAT number under{" "}
                    <a
                      href="#vat-number"
                      className="font-medium underline underline-offset-4"
                      onClick={(event) => {
                        event.preventDefault()
                        document.getElementById("vat-number")?.focus()
                      }}
                    >
                      Your business
                    </a>
                    , or untick this. A quote that adds VAT must show your VAT number.
                  </span>
                </p>
              ) : null}
            </SettingsSection>

            <SettingsSection title="Printed under the total" description="Optional. Left blank, the quote prints exactly as before." labelledBy="settings-quotes-printed">
              <div className="grid max-w-xl gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="payment-details">Payment details</Label>
                  <Textarea id="payment-details" value={draft.payment_details} onChange={(event) => set("payment_details", event.target.value)} maxLength={1000} rows={3} placeholder="Bank, account number, branch code" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="default-notes">Default notes for new quotes</Label>
                  <Textarea id="default-notes" value={draft.default_notes} onChange={(event) => set("default_notes", event.target.value)} maxLength={2000} rows={3} placeholder="For example: delivery lead time or payment terms" />
                </div>
              </div>
            </SettingsSection>
          </fieldset>
        </form>
      )}
    </SettingsPanel>
  )
}

const sortClients = (list: QuoteClient[]) => [...list].sort((a, b) => a.name.localeCompare(b.name))

/** Saved clients anyone in the workspace can pick on a quote. Changes apply at once. */
export function ClientsSettings({ companyId }: { companyId: string }) {
  const { state, setState, reload } = useQuoteSettingsData(companyId)
  const [draft, setDraft] = useState({ name: "", email: "", address: "" })
  const [busy, setBusy] = useState<string | null>(null)
  const [status, setStatus] = useState<SaveStatus>(null)
  const [confirm, setConfirm] = useState<QuoteClient | null>(null)
  const [confirmError, setConfirmError] = useState("")
  const started = Boolean(draft.name.trim() || draft.email.trim() || draft.address.trim())
  useReportDirty("clients", started)
  const clients = state && state !== "error" ? state.clients : null

  const update = (next: QuoteClient[]) => {
    setState((current) => (current && current !== "error" ? { ...current, clients: next } : current))
    emitQuoteSettings("openbids:quote-clients-changed", { companyId, clients: next })
  }

  const add = async () => {
    if (!clients || !draft.name.trim() || busy) return
    setBusy("add")
    setStatus(null)
    const result = await saveQuoteClient(companyId, draft).catch(() => ({ ok: false as const, message: "The client could not be saved. Retry." }))
    setBusy(null)
    if (!result.ok) return setStatus({ kind: "error", message: result.message })
    update(sortClients([...clients.filter((item) => item.id !== result.client.id), result.client]))
    setDraft({ name: "", email: "", address: "" })
    setStatus({ kind: "saved", message: `${result.client.name} added` })
  }

  const remove = async (client: QuoteClient) => {
    if (!clients) return
    setBusy(client.id)
    setConfirmError("")
    const result = await deleteQuoteClient(companyId, client.id).catch(() => ({ ok: false, message: "The client could not be removed. Retry." }))
    setBusy(null)
    if (!result.ok) return setConfirmError(result.message || "The client could not be removed. Retry.")
    update(clients.filter((item) => item.id !== client.id))
    setConfirm(null)
    setStatus({ kind: "saved", message: `${client.name} removed` })
  }

  return (
    <SettingsPanel title="Clients" description="Saved clients fill in the To block on a quote. Everyone in the workspace can add and remove them.">
      {!clients ? (
        <LoadState error={state === "error"} what="Clients" onRetry={reload} />
      ) : (
        <>
          <SettingsSection title="Add a client" labelledBy="settings-clients-add">
            <form
              className="grid max-w-xl gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault()
                void add()
              }}
            >
              <TextField id="new-client-name" label="Client name" value={draft.name} maxLength={200} onChange={(name) => setDraft({ ...draft, name })} />
              <TextField id="new-client-email" label="Email" type="email" value={draft.email} maxLength={254} onChange={(email) => setDraft({ ...draft, email })} />
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="new-client-address">Address</Label>
                <Textarea id="new-client-address" rows={3} value={draft.address} maxLength={1000} onChange={(event) => setDraft({ ...draft, address: event.target.value })} placeholder="One line per row, as it should print" />
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Button type="submit" disabled={!draft.name.trim() || busy !== null}>
                  {busy === "add" ? <Spinner /> : <IconUserPlus />}
                  Add client
                </Button>
                <InlineStatus status={status} />
              </div>
            </form>
          </SettingsSection>
          <SettingsSection title="Saved clients" description={clients.length ? `${clients.length} saved` : undefined} labelledBy="settings-clients-list">
            {clients.length ? (
              <ul className="divide-y rounded-lg border">
                {clients.map((client) => (
                  <li key={client.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{client.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[client.email, client.address.split(/\r?\n/).filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "No email or address"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      disabled={busy !== null}
                      aria-label={`Remove ${client.name}`}
                      onClick={() => {
                        setConfirmError("")
                        setConfirm(client)
                      }}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                No saved clients yet. Add one above, or save a client from any quote.
              </p>
            )}
          </SettingsSection>
        </>
      )}
      <ConfirmDialog
        open={confirm !== null}
        title={`Remove ${confirm?.name ?? "this client"}?`}
        description="It disappears from the client picker for everyone. Quotes already made for this client keep their details."
        confirm="Remove client"
        pending={busy !== null && busy === confirm?.id}
        error={confirmError}
        onConfirm={() => confirm && void remove(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </SettingsPanel>
  )
}
