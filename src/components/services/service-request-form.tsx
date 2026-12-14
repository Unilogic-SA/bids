"use client"

import { useEffect, useRef, useState, useTransition, type ChangeEvent, type FormEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { IconCircleCheck } from "@tabler/icons-react"

import { useAccount } from "@/components/account/account-provider"
import { useEmailGate } from "@/components/account/email-gate"
import { DateInput } from "@/components/date-input"
import { OptionSelect } from "@/components/option-select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { trackUmamiEvent } from "@/lib/analytics"
import { authPageHref } from "@/lib/auth/redirects"
import { getServiceRequestPrefill, submitServiceRequest } from "@/lib/services/actions"
import { todayInSouthAfrica } from "@/lib/quotes/presentation"
import { servicePath, serviceSpacePath, type Service } from "@/lib/services/catalogue"
import { ALL, BUSINESS_STAGES, COMPLIANCE_CHECKS, DRAFT_HELP, toggleChoice } from "@/lib/services/questions"
import { emptyRequestValues, parseServiceRequest, type ServiceRequestField, type ServiceRequestResult, type ServiceRequestValues } from "@/lib/services/request"
import { browserDraftStorage, clearServiceDraft, readServiceDraft, storeServiceDraft } from "@/lib/services/request-draft"
import type { WorkspacePage } from "@/lib/workspace/types"

type TextName = "name" | "company" | "note" | "tender" | "closing" | "deadline" | "stage" | "tenderOcid"
type SavedTender = { ocid: string; label: string }

const initialValues = (): ServiceRequestValues => ({ ...emptyRequestValues(), help: [ALL], checks: [ALL] })
const fieldId = (field: ServiceRequestField) => `service-request-${field}`

/** A tender's link from a saved bid: /services/tender-drafting?tender=<ocid>#request */
const linkedTender = () => {
  const ocid = new URLSearchParams(window.location.search).get("tender") ?? ""
  return /^[A-Za-z0-9_-]{1,200}$/.test(ocid) ? ocid : ""
}

/** The person's active bids that haven't closed, to pick a tender from. Empty when there are none or they can't be read. */
async function loadSavedTenders(companyId: string, signal: AbortSignal): Promise<SavedTender[]> {
  const response = await fetch(`/api/workspace?company=${companyId}&state=active&page=1`, { cache: "no-store", credentials: "same-origin", signal })
  if (!response.ok) return []
  const page = (await response.json()) as WorkspacePage
  return page.items
    .filter((bid) => !bid.outcome && bid.stage !== "submitted" && bid.source_available && !(bid.tender.closing_at && Date.parse(bid.tender.closing_at) < Date.now()))
    .map((bid) => ({
      ocid: bid.tender_ocid,
      label: [bid.tender.tender_no || bid.tender_snapshot.tender_no, bid.tender.title || bid.tender_snapshot.title || "Untitled notice"].filter(Boolean).join(" · "),
    }))
}

export function ServiceRequestForm({ service }: { service: Pick<Service, "slug" | "name" | "action"> }) {
  const { slug } = service
  const drafting = slug === "tender-drafting"
  const router = useRouter()
  const { account } = useAccount()
  const gate = useEmailGate()
  const { serviceRequest, setServiceRequest, setServiceDraft, requestAccount } = gate
  const signedIn = account.status === "signed-in"
  // Signing in remounts the page, so what a visitor typed before the email
  // gate comes back from the gate's memory. A full-page sign-in redirect
  // (Google, or a magic link in the same tab) clears that memory, so the effect
  // below falls back to this tab's sessionStorage copy.
  const [draft] = useState(() => (gate.serviceDraft?.slug === slug ? gate.serviceDraft.values : null))
  const [values, setValues] = useState<ServiceRequestValues>(() => draft ?? initialValues())
  const valuesRef = useRef(values)
  useEffect(() => {
    valuesRef.current = values
  }, [values])
  const touched = useRef<Set<ServiceRequestField>>(new Set(draft ? (Object.keys(draft) as ServiceRequestField[]).filter((field) => draft[field].length) : []))
  const [result, setResult] = useState<ServiceRequestResult | null>(null)
  const [sent, setSent] = useState(false)
  const [readyNote, setReadyNote] = useState(false)
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState<SavedTender[]>([])
  const form = useRef<HTMLFormElement>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const workspaceId = signedIn ? account.workspace.id : null
  const displayName = signedIn ? account.profile.displayName : null
  const workspaceName = signedIn ? account.workspace.name : null

  // Back from a full-page sign-in redirect: restore this tab's copy of the draft.
  useEffect(() => {
    if (draft) return
    const stored = readServiceDraft(browserDraftStorage(), slug)
    const linked = drafting ? linkedTender() : ""
    if (!stored && !linked) return
    const frame = requestAnimationFrame(() =>
      setValues((current) => {
        const next: ServiceRequestValues = { ...current, ...(linked ? { tenderOcid: linked } : null) }
        for (const field of Object.keys(stored ?? {}) as ServiceRequestField[])
          if (stored![field].length && !touched.current.has(field)) {
            Object.assign(next, { [field]: stored![field] })
            touched.current.add(field)
          }
        return next
      })
    )
    return () => cancelAnimationFrame(frame)
  }, [draft, slug, drafting])

  // Fill what OpenBids already knows, without overwriting anything typed.
  useEffect(() => {
    if (!signedIn) return
    const fill = (known: { name?: string; company?: string }) =>
      setValues((current) => ({
        ...current,
        name: touched.current.has("name") ? current.name : current.name || known.name || "",
        company: touched.current.has("company") ? current.company : current.company || known.company || "",
      }))
    let live = true
    getServiceRequestPrefill(workspaceId)
      .catch(() => null)
      .then((known) => {
        // The quote settings' business name beats the workspace's own name.
        if (live) fill({ name: known?.name || displayName || "", company: known?.company || workspaceName || "" })
      })
    return () => {
      live = false
    }
  }, [signedIn, workspaceId, displayName, workspaceName])

  useEffect(() => {
    if (!drafting || !workspaceId) return
    const controller = new AbortController()
    loadSavedTenders(workspaceId, controller.signal).then(
      (tenders) => !controller.signal.aborted && setSaved(tenders),
      () => undefined
    )
    return () => controller.abort()
  }, [drafting, workspaceId])

  function set(change: Partial<ServiceRequestValues>) {
    for (const field of Object.keys(change) as ServiceRequestField[]) touched.current.add(field)
    setValues((current) => ({ ...current, ...change }))
    // A corrected answer stops showing its old problem.
    setResult((current) => {
      if (!current || current.ok || !current.fields) return current
      const fields = { ...current.fields }
      for (const field of Object.keys(change) as ServiceRequestField[]) delete fields[field]
      return { ...current, fields }
    })
  }

  function refuse(response: ServiceRequestResult) {
    setResult(response)
    if (response.ok) return
    // Takes the person to the first answer that needs fixing.
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }

  function send(current: ServiceRequestValues, afterSignIn = false) {
    setReadyNote(false)
    startTransition(async () => {
      const response = await submitServiceRequest({ slug, ...current, website: honeypot.current?.value ?? "", companyId: workspaceId }).catch(
        (): ServiceRequestResult => ({ ok: false, code: "unavailable", message: "Your request could not be sent. Please try again." })
      )
      refuse(response)
      if (!response.ok) return
      setServiceDraft(null)
      clearServiceDraft(browserDraftStorage())
      // Analytics get the service only: never a name or email.
      trackUmamiEvent("service_request_sent", { slug })
      if (afterSignIn) trackUmamiEvent("tender_signup_action_done", { surface: "service" })
      setSent(true)
      // The sent form gives way to the request, so Back doesn't return to it.
      if (response.id) router.replace(serviceSpacePath(response.id))
    })
  }

  // Back from the email gate: send in place, or have the form ready to send.
  useEffect(() => {
    if (!signedIn || !workspaceId || serviceRequest?.slug !== slug) return
    setServiceRequest(null)
    if (serviceRequest.send) send(valuesRef.current, true)
    else setReadyNote(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per hand-off
  }, [signedIn, workspaceId, serviceRequest, slug, setServiceRequest])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || account.status === "loading") return
    const parsed = parseServiceRequest({ slug, ...values })
    if (!parsed.ok) return refuse({ ok: false, code: "invalid", message: parsed.message, fields: parsed.fields })
    setResult(null)
    if (signedIn) return send(values)
    // Signed out: the form is checked, so ask for an email and send in place.
    if (honeypot.current?.value.trim()) return setSent(true)
    setServiceDraft({ slug, values })
    storeServiceDraft(browserDraftStorage(), slug, values)
    requestAccount({ kind: "service", slug })
  }

  if (sent)
    return (
      <Alert role="status">
        <IconCircleCheck />
        <AlertTitle>Request sent</AlertTitle>
        <AlertDescription>Opening your request. We&rsquo;ll reply there within one working day.</AlertDescription>
      </Alert>
    )

  const errors = result && !result.ok ? (result.fields ?? {}) : {}
  const formError = result && !result.ok && (result.code !== "invalid" || !result.fields) ? result.message : null
  // Fields stay usable while the account loads; only sending waits for it.
  const busy = pending || account.status === "loading"
  const text = (field: TextName) => ({
    id: fieldId(field),
    name: field,
    value: values[field],
    disabled: pending,
    "aria-invalid": Boolean(errors[field]) || undefined,
    "aria-describedby": errors[field] ? `${fieldId(field)}-error` : undefined,
  })
  const typed = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [event.target.name]: event.target.value })
  const today = todayInSouthAfrica()
  // A linked tender that isn't in the list yet (or at all) can still be asked about.
  const tenders = values.tenderOcid && !saved.some((tender) => tender.ocid === values.tenderOcid) ? [{ ocid: values.tenderOcid, label: "The tender you opened" }, ...saved] : saved

  return (
    <form ref={form} onSubmit={submit} noValidate aria-busy={pending} aria-label={service.action}>
      {/* Honeypot for simple bots; people never see or fill it. */}
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <FieldGroup className="gap-5">
        {drafting ? (
          <>
            {tenders.length ? (
              <TextRow field="tenderOcid" label="Which tender?" error={errors.tenderOcid}>
                <OptionSelect
                  {...text("tenderOcid")}
                  onValueChange={(tenderOcid) => set({ tenderOcid })}
                  options={[...tenders.map((tender) => ({ value: tender.ocid, label: tender.label })), { value: "", label: "Another tender" }]}
                />
                <FieldDescription className="text-xs">From your saved bids.</FieldDescription>
              </TextRow>
            ) : null}
            {values.tenderOcid ? null : (
              <>
                <TextRow field="tender" label={tenders.length ? "Tell us about the tender" : "Which tender?"} error={errors.tender}>
                  <Textarea {...text("tender")} onChange={typed} rows={2} maxLength={500} placeholder="The tender number, who it's from, or a link" className="min-h-16" />
                </TextRow>
                <TextRow field="closing" label="Closing date" optional error={errors.closing}>
                  <DateInput {...text("closing")} min={today} onValueChange={(closing) => set({ closing })} />
                </TextRow>
              </>
            )}
            <Choices legend="What do you need help with?" field="help" options={DRAFT_HELP} chosen={values.help} error={errors.help} disabled={pending} onChange={(help) => set({ help })} />
          </>
        ) : (
          <>
            <FieldSet data-invalid={Boolean(errors.stage)} className="gap-2.5">
              <FieldLegend variant="label" className="mb-2.5">
                What describes your business?
              </FieldLegend>
              <RadioGroup name="stage" value={values.stage} disabled={pending} aria-invalid={Boolean(errors.stage)} onValueChange={(stage) => set({ stage })} className="gap-2">
                {BUSINESS_STAGES.map((option) => (
                  <Choice key={option.value} id={`${fieldId("stage")}-${option.value}`} label={option.label}>
                    <RadioGroupItem id={`${fieldId("stage")}-${option.value}`} value={option.value} aria-invalid={Boolean(errors.stage) || undefined} />
                  </Choice>
                ))}
              </RadioGroup>
              {errors.stage ? <FieldError>{errors.stage}</FieldError> : null}
            </FieldSet>
            <Choices legend="What should we check?" field="checks" options={COMPLIANCE_CHECKS} chosen={values.checks} error={errors.checks} disabled={pending} onChange={(checks) => set({ checks })} />
            <TextRow field="deadline" label="Do you need it by a date?" optional error={errors.deadline}>
              <DateInput {...text("deadline")} min={today} onValueChange={(deadline) => set({ deadline })} />
            </TextRow>
          </>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextRow field="name" label="Your name" error={errors.name}>
            <Input {...text("name")} onChange={typed} autoComplete="name" required maxLength={200} />
          </TextRow>
          <TextRow field="company" label="Business name" optional error={errors.company}>
            <Input {...text("company")} onChange={typed} autoComplete="organization" maxLength={200} />
          </TextRow>
        </div>
        <TextRow field="note" label="Anything else we should know?" optional error={errors.note}>
          <Textarea {...text("note")} onChange={typed} rows={3} maxLength={2000} className="min-h-20" />
        </TextRow>
        {readyNote ? (
          <p role="status" className="text-sm text-muted-foreground">
            You&rsquo;re signed in. Check your answers and send your request.
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="text-sm text-destructive">
            {formError}
            {result && !result.ok && result.code === "unauthorized" ? (
              <>
                {" "}
                <a className="font-medium underline underline-offset-4" href={authPageHref("/sign-in", servicePath(slug))}>
                  Sign in
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <Field className="gap-2.5">
          <Button type="submit" size="lg" disabled={busy}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {pending ? "Sending…" : service.action}
          </Button>
          <FieldDescription className="text-center text-xs text-balance">
            Free to ask. We reply within one working day, and you can send us your documents as soon as your request opens.
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}

function TextRow({ field, label, optional = false, error, children }: { field: TextName; label: string; optional?: boolean; error?: string; children: ReactNode }) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={fieldId(field)} className="gap-1">
        {label} {optional ? <span className="font-normal text-muted-foreground">(optional)</span> : null}
      </FieldLabel>
      {children}
      {error ? <FieldError id={`${fieldId(field)}-error`}>{error}</FieldError> : null}
    </Field>
  )
}

function Choice({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <FieldLabel htmlFor={id} className="font-normal">
      <Field orientation="horizontal" className="items-center gap-2.5 pointer-coarse:min-h-11">
        {children}
        <span className="min-w-0 flex-1 text-sm leading-5">{label}</span>
      </Field>
    </FieldLabel>
  )
}

function Choices({
  legend,
  field,
  options,
  chosen,
  error,
  disabled,
  onChange,
}: {
  legend: string
  field: "help" | "checks"
  options: { value: string; label: string }[]
  chosen: string[]
  error?: string
  disabled: boolean
  onChange: (next: string[]) => void
}) {
  return (
    <FieldSet data-invalid={Boolean(error)} className="gap-2.5">
      <FieldLegend variant="label" className="mb-2.5">
        {legend}
      </FieldLegend>
      <div data-slot="checkbox-group" className="grid gap-2">
        {options.map((option) => {
          const id = `${fieldId(field)}-${option.value}`
          return (
            <Choice key={option.value} id={id} label={option.label}>
              <Checkbox
                id={id}
                checked={chosen.includes(option.value)}
                disabled={disabled}
                aria-invalid={Boolean(error) || undefined}
                onCheckedChange={(checked) => onChange(toggleChoice(chosen, option.value, checked === true))}
              />
            </Choice>
          )
        })}
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </FieldSet>
  )
}
