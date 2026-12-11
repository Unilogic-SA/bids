"use client"

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { IconCircleCheck } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useAccount } from "@/components/account/account-provider"
import { useEmailGate } from "@/components/account/email-gate"
import { trackUmamiEvent } from "@/lib/analytics"
import { authPageHref } from "@/lib/auth/redirects"
import { getServiceRequestPrefill, submitServiceRequest } from "@/lib/services/actions"
import { servicePath } from "@/lib/services/catalogue"
import { parseServiceRequest, type ServiceRequestField, type ServiceRequestResult } from "@/lib/services/request"
import { browserDraftStorage, clearServiceDraft, readServiceDraft, storeServiceDraft } from "@/lib/services/request-draft"

type Values = Record<ServiceRequestField, string>
const EMPTY: Values = { name: "", phone: "", company: "", note: "" }

export function ServiceRequestForm({ slug, name }: { slug: string; name: string }) {
  const { account } = useAccount()
  const gate = useEmailGate()
  const { serviceRequest, setServiceRequest, setServiceDraft, requestAccount } = gate
  const signedIn = account.status === "signed-in"
  // Signing in remounts the page, so what a visitor typed before the email
  // gate comes back from the gate's memory. A full-page sign-in redirect
  // (Google, or a magic link in the same tab) clears that memory, so the effect
  // below falls back to this tab's sessionStorage copy.
  const [draft] = useState(() => (gate.serviceDraft?.slug === slug ? gate.serviceDraft.values : null))
  const [values, setValues] = useState<Values>(draft ?? EMPTY)
  const valuesRef = useRef(values)
  useEffect(() => {
    valuesRef.current = values
  }, [values])
  const touched = useRef<Set<ServiceRequestField>>(
    new Set(draft ? (Object.keys(draft) as ServiceRequestField[]).filter((field) => draft[field]) : []),
  )
  const [result, setResult] = useState<ServiceRequestResult | null>(null)
  const [sent, setSent] = useState(false)
  const [readyNote, setReadyNote] = useState(false)
  const [pending, startTransition] = useTransition()
  const honeypot = useRef<HTMLInputElement>(null)
  const workspaceId = signedIn ? account.workspace.id : null
  const displayName = signedIn ? account.profile.displayName : null
  const workspaceName = signedIn ? account.workspace.name : null

  // Back from a full-page sign-in redirect: restore this tab's copy of the draft.
  useEffect(() => {
    if (draft) return
    const stored = readServiceDraft(browserDraftStorage(), slug)
    if (!stored) return
    setValues((current) => {
      const next = { ...current }
      for (const field of Object.keys(stored) as ServiceRequestField[])
        if (stored[field] && !touched.current.has(field)) {
          next[field] = stored[field]
          touched.current.add(field)
        }
      return next
    })
  }, [draft, slug])

  // Fill what OpenBids already knows, without overwriting anything typed.
  useEffect(() => {
    if (!signedIn) return
    const fill = (known: Partial<Values>) =>
      setValues((current) => {
        const next = { ...current }
        for (const [field, value] of Object.entries(known) as [ServiceRequestField, string | undefined][])
          if (value && !touched.current.has(field) && !current[field]) next[field] = value
        return next
      })
    fill({ name: displayName ?? "", company: workspaceName ?? "" })
    let live = true
    getServiceRequestPrefill(workspaceId).then((known) => {
      if (live && known) fill(known)
    })
    return () => {
      live = false
    }
  }, [signedIn, workspaceId, displayName, workspaceName])

  function change(field: ServiceRequestField, value: string) {
    touched.current.add(field)
    setValues((current) => ({ ...current, [field]: value }))
  }

  function send(current: Values, afterSignIn = false) {
    setReadyNote(false)
    startTransition(async () => {
      const response = await submitServiceRequest({
        slug,
        ...current,
        website: honeypot.current?.value ?? "",
        companyId: workspaceId,
      }).catch((): ServiceRequestResult => ({
        ok: false,
        code: "unavailable",
        message: "Your request could not be sent. Please try again.",
      }))
      setResult(response)
      if (response.ok) {
        setSent(true)
        setServiceDraft(null)
        clearServiceDraft(browserDraftStorage())
        // Analytics get the service only: never a name, phone or email.
        trackUmamiEvent("service_request_sent", { slug })
        if (afterSignIn) trackUmamiEvent("tender_signup_action_done", { surface: "service" })
      }
    })
  }

  // Back from the email gate: send in place, or have the form ready to press Request.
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
    if (signedIn) return send(values)
    // Signed out: check the form first, then ask for an email and send in place.
    if (honeypot.current?.value.trim()) return setSent(true)
    const parsed = parseServiceRequest({ slug, ...values })
    if (!parsed.ok) return setResult({ ok: false, code: "invalid", message: parsed.message, fields: parsed.fields })
    setResult(null)
    setServiceDraft({ slug, values })
    storeServiceDraft(browserDraftStorage(), slug, values)
    requestAccount({ kind: "service", slug })
  }

  if (sent)
    return (
      <div role="status" className="flex gap-3 rounded-xl border bg-muted/40 p-4">
        <IconCircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary dark:text-foreground" />
        <div className="space-y-1 text-sm leading-6">
          <p className="font-medium">Request sent. We&rsquo;ll contact you within one working day.</p>
          <p className="text-muted-foreground">We&rsquo;ve emailed you a copy. No payment has been taken.</p>
        </div>
      </div>
    )

  const fieldError = (field: ServiceRequestField) => (result && !result.ok ? result.fields?.[field] : undefined)
  const formError = result && !result.ok && !Object.keys(result.fields ?? {}).length ? result.message : null
  // Fields stay usable while the account loads; only sending waits for it.
  const busy = pending || account.status === "loading"

  return (
    <form onSubmit={submit} noValidate aria-busy={pending} aria-label={`Request ${name}`}>
      {/* Honeypot for simple bots; people never see or fill it. */}
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="name" label="Your name" autoComplete="name" required value={values.name} error={fieldError("name")} disabled={pending} onChange={change} />
          <TextField
            id="phone"
            label="Phone or WhatsApp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="082 123 4567"
            required
            value={values.phone}
            error={fieldError("phone")}
            disabled={pending}
            onChange={change}
          />
        </div>
        <TextField id="company" label="Company name" optional autoComplete="organization" value={values.company} error={fieldError("company")} disabled={pending} onChange={change} />
        <Field data-invalid={Boolean(fieldError("note"))}>
          <FieldLabel htmlFor="service-request-note">
            Anything we should know? <span className="font-normal text-muted-foreground">(optional)</span>
          </FieldLabel>
          <Textarea
            id="service-request-note"
            rows={3}
            maxLength={2000}
            value={values.note}
            disabled={pending}
            aria-invalid={Boolean(fieldError("note"))}
            onChange={(event) => change("note", event.target.value)}
            className="min-h-20 bg-background"
          />
          {fieldError("note") ? <FieldError>{fieldError("note")}</FieldError> : null}
        </Field>
        {readyNote ? (
          <p role="status" className="text-sm text-muted-foreground">
            You&rsquo;re signed in. Check your details and press Request to send it.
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
        <Field orientation="horizontal" className="flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" disabled={busy}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {pending ? "Sending…" : "Request"}
          </Button>
          <FieldDescription className="text-xs">We&rsquo;ll contact you within one working day.</FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}

function TextField({
  id,
  label,
  optional = false,
  value,
  error,
  onChange,
  ...input
}: Omit<React.ComponentProps<typeof Input>, "id" | "onChange" | "value"> & {
  id: Exclude<ServiceRequestField, "note">
  label: string
  optional?: boolean
  value: string
  error?: string
  onChange: (field: ServiceRequestField, value: string) => void
}) {
  const inputId = `service-request-${id}`
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={inputId}>
        {label} {optional ? <span className="font-normal text-muted-foreground">(optional)</span> : null}
      </FieldLabel>
      <Input
        id={inputId}
        name={id}
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        onChange={(event) => onChange(id, event.target.value)}
        className="bg-background"
        {...input}
      />
      {error ? <FieldError id={`${inputId}-error`}>{error}</FieldError> : null}
    </Field>
  )
}
