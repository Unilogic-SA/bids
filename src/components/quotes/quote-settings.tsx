"use client"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { IconAlertTriangle, IconPlus, IconTrash, IconUpload } from "@tabler/icons-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { saveQuoteProfile } from "@/lib/quotes/actions"
import { formatWholeRands, parsePercent, parseRandsToCents } from "@/lib/quotes/pricing"
import type { QuoteClient, QuoteProfile, QuoteProfileInput } from "@/lib/quotes/types"
import { SavedClients } from "./quote-editor-parts"
import { QuotesShell } from "./quotes-shell"

export function QuoteSettingsPage() {
  return <QuotesShell next="/workspace/quotes/settings">{(context) => <QuoteSettings key={context.companyId} {...context} />}</QuotesShell>
}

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

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description ? <p className="text-xs leading-5 text-muted-foreground">{description}</p> : null}
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
    </section>
  )
}

function TextField({ id, label, value, onChange, ...props }: { id: string; label: string; value: string; onChange: (value: string) => void } & Omit<React.ComponentProps<"input">, "onChange" | "value" | "id">) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 sm:h-8" {...props} />
    </div>
  )
}

function QuoteSettings({ companyId, owner }: { companyId: string; workspaceName: string; owner: boolean }) {
  const [state, setState] = useState<{ draft: Draft | null; error: boolean }>({ draft: null, error: false })
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [clients, setClients] = useState<QuoteClient[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/workspace/quotes?${new URLSearchParams({ company: companyId, settings: "1" })}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Settings unavailable")
        const body = (await response.json()) as { profile: QuoteProfile; clients?: QuoteClient[] }
        setState({ draft: toDraft(body.profile), error: false })
        setClients(body.clients ?? [])
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ draft: null, error: true })
      })
    return () => controller.abort()
  }, [companyId, retry])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const draft = state.draft
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDirty(true)
    setState((current) => (current.draft ? { ...current, draft: { ...current.draft, [key]: value } } : current))
  }
  const setTier = (key: number, patch: Partial<TierDraft>) =>
    draft && set("tiers", draft.tiers.map((tier) => (tier.key === key ? { ...tier, ...patch } : tier)))

  const save = async () => {
    if (!draft || saving) return
    const input = fromDraft(draft)
    if (typeof input === "string") {
      toast.error(input)
      return
    }
    setSaving(true)
    const result = await saveQuoteProfile(companyId, input)
    setSaving(false)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    setDirty(false)
    setState({ draft: toDraft(result.profile), error: false })
    toast.success("Quote settings saved")
  }

  return (
    <>
      <div className="space-y-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/workspace/quotes">Quotes</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Settings</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Quote settings</h1>
          <p className="text-sm text-muted-foreground">Your business details, pricing rules and VAT, used on every quote in this workspace.</p>
        </div>
      </div>
      {state.error ? (
        <Alert>
          <AlertDescription>
            Quote settings could not be loaded.
            <Button size="sm" variant="outline" className="ml-2" onClick={() => setRetry((value) => value + 1)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : !draft ? (
        <div className="space-y-4" aria-busy="true">
          <span className="sr-only" role="status">Loading quote settings…</span>
          <Skeleton className="h-8 w-full max-w-lg" />
          <Skeleton className="h-8 w-full max-w-lg" />
          <Skeleton className="h-24 w-full max-w-lg" />
        </div>
      ) : (
        <form
          className="max-w-4xl space-y-8 pb-8"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          {!owner ? (
            <Alert>
              <AlertDescription>Only the workspace owner can change these settings.</AlertDescription>
            </Alert>
          ) : null}
          <fieldset disabled={!owner || saving} className="space-y-8">
            <Section title="Your business" description="Printed in the From block and top-right corner of every quote.">
              <TextField id="business-name" label="Business name" value={draft.business_name} onChange={(value) => set("business_name", value)} maxLength={200} autoComplete="organization" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="registration-number" label="Registration number" value={draft.registration_number} onChange={(value) => set("registration_number", value)} maxLength={100} />
                <TextField id="vat-number" label="VAT number" value={draft.vat_number} onChange={(value) => set("vat_number", value)} maxLength={50} placeholder="Leave blank if not registered" aria-invalid={draft.vat_registered && !draft.vat_number.trim() ? true : undefined} />
                <TextField id="business-email" label="Email" type="email" value={draft.email} onChange={(value) => set("email", value)} maxLength={254} autoComplete="email" />
                <TextField id="business-phone" label="Phone" type="tel" value={draft.phone} onChange={(value) => set("phone", value)} maxLength={50} autoComplete="tel" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="business-address">Address</Label>
                <Textarea id="business-address" value={draft.address} onChange={(event) => set("address", event.target.value)} maxLength={1000} rows={4} placeholder={"One line per row, as it should print"} />
              </div>
              <div className="grid gap-2">
                <Label>Logo</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex size-20 items-center justify-center overflow-hidden rounded-md border bg-background">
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
                        set("logo_data_url", await readLogo(file))
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "The logo could not be read.")
                      }
                    }}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
                    <IconUpload />
                    {draft.logo_data_url ? "Replace logo" : "Upload logo"}
                  </Button>
                  {draft.logo_data_url ? (
                    <Button type="button" size="sm" variant="ghost" onClick={() => set("logo_data_url", null)}>
                      Remove
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">PNG or JPEG. Square logos print best.</p>
              </div>
            </Section>
            <Separator />
            <Section title="Numbering" description="New quotes take the next free number. Numbers already used are skipped.">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="next-number" label="Next quote number" inputMode="numeric" value={draft.next_number} onChange={(value) => set("next_number", value)} />
                <TextField id="validity-days" label="Days a quote stays valid" inputMode="numeric" value={draft.validity_days} onChange={(value) => set("validity_days", value)} />
              </div>
            </Section>
            <Separator />
            <Section title="Markup tiers" description="The default markup for a line, chosen by its unit cost. You can override it on any line.">
              <div className="w-full max-w-md overflow-hidden rounded-md border">
                <div className="grid grid-cols-[minmax(0,14rem)_6rem_2rem] items-center gap-2 border-b bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  <span>Unit cost up to</span>
                  <span>Markup</span>
                  <span className="sr-only">Remove</span>
                </div>
                {draft.tiers.map((tier, index) => {
                  const last = index === draft.tiers.length - 1
                  const previous = index === 0 ? null : parseRandsToCents(draft.tiers[index - 1].upTo)
                  return (
                    <div key={tier.key} className="grid grid-cols-[minmax(0,14rem)_6rem_2rem] items-center gap-2 border-b px-3 py-2 last:border-b-0">
                      {last ? (
                        <span className="text-sm text-muted-foreground">{previous ? `${formatWholeRands(previous)} and above` : "Any cost"}</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">R</span>
                          <Input aria-label={`Tier ${index + 1} upper limit in rands`} inputMode="decimal" value={tier.upTo} onChange={(event) => setTier(tier.key, { upTo: event.target.value })} className="h-9 tabular-nums sm:h-8" />
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Input aria-label={`Tier ${index + 1} markup percent`} inputMode="decimal" value={tier.percent} onChange={(event) => setTier(tier.key, { percent: event.target.value })} className="h-9 tabular-nums sm:h-8" />
                        <span className="text-sm text-muted-foreground">%</span>
                      </div>
                      {draft.tiers.length > 1 ? (
                        <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove tier ${index + 1}`} onClick={() => set("tiers", draft.tiers.filter((item) => item.key !== tier.key))}>
                          <IconTrash />
                        </Button>
                      ) : <span />}
                    </div>
                  )
                })}
              </div>
              {draft.tiers.length < 8 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-fit"
                  onClick={() => set("tiers", [...draft.tiers.slice(0, -1), { key: ++tierKey, upTo: "", percent: draft.tiers.at(-1)?.percent || "" }, draft.tiers.at(-1) as TierDraft])}
                >
                  <IconPlus />
                  Add tier
                </Button>
              ) : null}
              <div className="flex items-start gap-3">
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
            </Section>
            <Separator />
            <Section title="VAT" description="When on, new quotes add VAT to the total. You can switch it off on a single quote.">
              <div className="flex items-start gap-3">
                <Checkbox id="vat-registered" checked={draft.vat_registered} onCheckedChange={(checked) => set("vat_registered", checked === true)} className="mt-0.5" />
                <Label htmlFor="vat-registered">My business is VAT registered</Label>
              </div>
              {draft.vat_registered ? (
                <div className="max-w-40">
                  <TextField id="vat-rate" label="VAT rate (%)" inputMode="decimal" value={draft.vat_rate} onChange={(value) => set("vat_rate", value)} />
                </div>
              ) : null}
              {draft.vat_registered && !draft.vat_number.trim() ? (
                <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                  <IconAlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
                  <span>
                    Add your VAT number under{" "}
                    <a href="#vat-number" className="font-medium underline underline-offset-4">Your business</a>
                    , or untick this. A quote that adds VAT must show your VAT number.
                  </span>
                </p>
              ) : null}
            </Section>
            <Separator />
            <Section title="Printed under the total" description="Optional. Left blank, the quote prints exactly as before.">
              <div className="grid gap-1.5">
                <Label htmlFor="payment-details">Payment details</Label>
                <Textarea id="payment-details" value={draft.payment_details} onChange={(event) => set("payment_details", event.target.value)} maxLength={1000} rows={3} placeholder="Bank, account number, branch code" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="default-notes">Default notes for new quotes</Label>
                <Textarea id="default-notes" value={draft.default_notes} onChange={(event) => set("default_notes", event.target.value)} maxLength={2000} rows={3} placeholder="For example: delivery lead time or payment terms" />
              </div>
            </Section>
          </fieldset>
          {owner && (dirty || saving) ? (
            <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-lg md:border">
              <span className="text-xs text-muted-foreground">Unsaved changes</span>
              <Button type="submit" size="sm" className="h-10 sm:h-8" disabled={saving || !dirty || (draft.vat_registered && !draft.vat_number.trim())}>
                {saving ? <Spinner /> : null}
                Save settings
              </Button>
            </div>
          ) : null}
        </form>
      )}
      {draft ? (
        <div className="max-w-4xl border-t pt-8">
          <Section title="Saved clients" description="Pick these on any quote to fill in the client. Everyone in the workspace can add and remove them.">
            <SavedClients companyId={companyId} clients={clients} onChange={setClients} />
          </Section>
        </div>
      ) : null}
    </>
  )
}
