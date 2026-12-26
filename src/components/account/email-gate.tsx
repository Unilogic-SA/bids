"use client"

// Email-only account gate for signed-out visitors (Save, Request a service,
// and "email me a code" on /sign-in). One field, then a code; the original action
// completes in place. See docs/authentication.md "Email-only sign-up".
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useAccount } from "@/components/account/account-provider"
import { useWorkspace } from "@/components/workspace/workspace-provider"
import { initialCustomerActionState, unansweredCustomerAction, workspaceLabel, type CustomerActionState } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { EMAIL_RULE, useFieldErrors } from "@/hooks/use-field-errors"
import { sendEmailSignInCode, verifyEmailSignInCode } from "@/lib/auth/actions"
import { claimEmailGateIntent, clearEmailGateIntent, intentNext, storeEmailGateIntent, type EmailGateIntent } from "@/lib/auth/email-gate-intent"
import { trackUmamiEvent } from "@/lib/analytics"
import { fillInHref } from "@/lib/fill-in/copies"
import { findService } from "@/lib/services/catalogue"
import type { ServiceDraftValues } from "@/lib/services/request-draft"
import { readTenderBookmarks } from "@/lib/tenders/bookmarks"
import { focusOnOpen } from "@/lib/focus"
import { acknowledgeGuestImport, BOOKMARK_CHANGE_EVENT, browserBookmarkStorage } from "@/lib/workspace/import"
import { SocialSignIn, useSocialSignIn } from "./social-sign-in"

type Step = "email" | "code" | "finishing"
type Finishing = { intent: EmailGateIntent; newAccount: boolean }
/** What a signed-out visitor typed into a service request. Memory only, never stored. */
export type ServiceDraft = { slug: string; values: ServiceDraftValues }
/** A service request to pick up once signed in: send it now (this tab's dialog) or just get the form ready. */
export type ServiceRequestHandoff = { slug: string; send: boolean }
type GateContext = {
  /** Opens the email-code dialog. Pass an address the visitor already typed so they don't type it twice. */
  requestAccount: (intent: EmailGateIntent, email?: string) => void
  finishing: Finishing | null
  complete: () => void
  serviceDraft: ServiceDraft | null
  setServiceDraft: (draft: ServiceDraft | null) => void
  serviceRequest: ServiceRequestHandoff | null
  setServiceRequest: (request: ServiceRequestHandoff | null) => void
}
const Context = createContext<GateContext>({
  requestAccount: () => {},
  finishing: null,
  complete: () => {},
  serviceDraft: null,
  setServiceDraft: () => {},
  serviceRequest: null,
  setServiceRequest: () => {},
})
export function useEmailGate() { return useContext(Context) }

const storage = () => { try { return window.localStorage } catch { return null } }
// Funnel events. `surface` is save | service | sign-in; no email, name, phone or code is ever sent.
const track = (name: string, data: Record<string, string | boolean | undefined> = {}) => trackUmamiEvent(`tender_signup_${name}`, data)

const copy: Record<Exclude<EmailGateIntent["kind"], "service">, { title: string; description: string; working: string }> = {
  save: { title: "Save this tender", description: "Enter your email to get a free workspace for the tenders you’re tracking. No password needed.", working: "Saving to your workspace…" },
  "sign-in": { title: "Sign in with an email code", description: "We’ll email you a code. No password needed.", working: "Signing you in…" },
}
function gateCopy(intent: EmailGateIntent | null) {
  if (!intent) return copy.save
  if (intent.kind === "save" && intent.document)
    return { ...copy.save, title: "Save this tender and fill in the form", description: "Enter your email to get a free workspace that keeps your filled-in form with the tender. No password needed." }
  if (intent.kind !== "service") return copy[intent.kind]
  return {
    title: findService(intent.slug)?.action ?? "Request this service",
    description: "Enter your email to get a free workspace, where you follow your request and chat with us. No password needed.",
    working: "Sending your request…",
  }
}

export function EmailGateProvider({ children }: { children: ReactNode }) {
  const { account, refreshAccount } = useAccount()
  const [open, setOpen] = useState(false)
  const [intent, setIntent] = useState<EmailGateIntent | null>(null)
  const [step, setStep] = useState<Step>("email")
  const [email, setEmail] = useState("")
  const [resendAfter, setResendAfter] = useState(0)
  const [finishing, setFinishing] = useState<Finishing | null>(null)
  const [serviceDraft, setServiceDraft] = useState<ServiceDraft | null>(null)
  const [serviceRequest, setServiceRequest] = useState<ServiceRequestHandoff | null>(null)

  const requestAccount = useCallback((next: EmailGateIntent, typed?: string) => {
    const address = typed?.trim()
    if (address) setEmail(address)
    setIntent(next)
    setStep("email")
    setFinishing(null)
    setOpen(true)
    track("prompt_open", { surface: next.kind })
  }, [])
  const complete = useCallback(() => { setFinishing(null); setOpen(false) }, [])

  const verified = useCallback((newAccount: boolean) => {
    if (!intent) return
    track("verified", { surface: intent.kind, is_new: newAccount })
    setStep("finishing")
    setFinishing({ intent, newAccount })
    refreshAccount({ foreground: true })
  }, [intent, refreshAccount])

  // Signed in elsewhere while the code step was open: the emailed link in
  // another tab. The account broadcast lands here; finish the same action.
  useEffect(() => {
    if (open && step === "code" && intent && account.status === "signed-in") {
      track("verified", { surface: intent.kind, via: "link" })
      // Only one tab may complete the action: whoever claims the stored intent.
      // If the link's own tab (or this tab's runner) already took it, just close.
      const claimed = claimEmailGateIntent(storage())
      queueMicrotask(() => {
        if (claimed) { setStep("finishing"); setFinishing({ intent, newAccount: false }) }
        else setOpen(false)
      })
    }
  }, [open, step, intent, account.status])

  function onOpenChange(next: boolean) {
    if (next || step === "finishing") return
    // Keep the intent once a code was sent: the visitor may still tap the emailed link.
    if (step === "email") clearEmailGateIntent(storage())
    track("prompt_close", { surface: intent?.kind, step })
    setOpen(false)
  }

  const text = gateCopy(intent)
  return (
    <Context.Provider value={{ requestAccount, finishing, complete, serviceDraft, setServiceDraft, serviceRequest, setServiceRequest }}>
      {children}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="gap-5 sm:max-w-sm" showCloseButton={step !== "finishing"}>
          <DialogHeader>
            <DialogTitle>{step === "email" ? text.title : "Check your email"}</DialogTitle>
            <DialogDescription>
              {step === "email" ? text.description : <>We sent a code to <span className="font-medium break-all text-foreground">{email}</span>.</>}
            </DialogDescription>
          </DialogHeader>
          {!intent ? null : step === "email" ? (
            <EmailStep intent={intent} email={email} onSent={(value, after) => {
              setEmail(value)
              setResendAfter(after)
              storeEmailGateIntent(storage(), intent)
              track("code_sent", { surface: intent.kind })
              setStep("code")
            }} />
          ) : step === "code" ? (
            <CodeStep intent={intent} email={email} resendAfter={resendAfter} onVerified={verified} onChangeEmail={() => { clearEmailGateIntent(storage()); setStep("email") }} />
          ) : (
            <FinishingStep label={text.working} failed={account.status === "unavailable"} onRetry={() => refreshAccount({ foreground: true })} />
          )}
        </DialogContent>
      </Dialog>
    </Context.Provider>
  )
}

function EmailStep({ intent, email, onSent }: { intent: EmailGateIntent; email: string; onSent: (email: string, resendAfter: number) => void }) {
  const [state, action, pending] = useAccountAction(sendEmailSignInCode, { ...initialCustomerActionState, email }, unansweredCustomerAction)
  const social = useSocialSignIn()
  const handled = useRef<CustomerActionState | null>(null)
  useEffect(() => {
    if (state.status !== "sent" || handled.current === state) return
    handled.current = state
    onSent(state.email, state.resendAfter || 0)
  }, [state, onSent])
  const busy = pending || social.pending
  const { errors, check, form } = useFieldErrors({ email: EMAIL_RULE })
  const problem = errors.email ?? (state.status === "error" || state.status === "unavailable" ? state.message : "")
  const invalid = Boolean(problem)
  return (
    <FieldGroup className="gap-4">
      <form {...form} action={action} onSubmit={check} aria-busy={pending}>
        <input type="hidden" name="next" value={intentNext(intent)} />
        {/* Honeypot for simple bots; people never see or fill it. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <FieldGroup>
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor="email-gate-email" className="sr-only">Email</FieldLabel>
            <Input id="email-gate-email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@company.co.za" defaultValue={state.email} required ref={focusOnOpen} disabled={busy} aria-invalid={invalid} aria-describedby={invalid ? "email-gate-message" : undefined} />
            {invalid ? <FieldError id="email-gate-message">{problem}</FieldError> : null}
          </Field>
          <Button type="submit" disabled={busy}>
            {pending ? <><Spinner aria-hidden="true" />Sending code…</> : "Continue with email"}
          </Button>
        </FieldGroup>
      </form>
      <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card max-sm:*:data-[slot=field-separator-content]:bg-background">or</FieldSeparator>
      <div onSubmitCapture={() => {
        storeEmailGateIntent(storage(), intent)
        track("social", { surface: intent.kind, provider: "google" })
      }}>
        <SocialSignIn social={social} next={intentNext(intent)} mode="sign-up" disabled={busy} />
      </div>
      <FieldDescription className="text-center text-xs">
        We’ll use your email for your account and sign-in only. By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy policy</Link>.
      </FieldDescription>
    </FieldGroup>
  )
}

function CodeStep({ intent, email, resendAfter, onVerified, onChangeEmail }: { intent: EmailGateIntent; email: string; resendAfter: number; onVerified: (newAccount: boolean) => void; onChangeEmail: () => void }) {
  const [state, action, pending] = useAccountAction(verifyEmailSignInCode, initialCustomerActionState, unansweredCustomerAction)
  const [resend, resendAction, resending] = useAccountAction(sendEmailSignInCode, { ...initialCustomerActionState, resendAfter }, unansweredCustomerAction)
  const [now, setNow] = useState(() => Date.now())
  const handled = useRef<CustomerActionState | null>(null)
  useEffect(() => {
    if (state.status !== "success" || handled.current === state) return
    handled.current = state
    onVerified(Boolean(state.newAccount))
  }, [state, onVerified])
  const deadline = resend.resendAfter || 0
  useEffect(() => {
    if (deadline <= Date.now()) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [deadline])
  useEffect(() => { if (resend.status === "sent" && resend !== initialCustomerActionState) track("code_resent", { surface: intent.kind }) }, [resend, intent.kind])
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  const { errors, check, form } = useFieldErrors({ code: { missing: "Enter the code from the email.", wrong: "Enter the code as it is in the email, numbers only." } })
  const problem = errors.code ?? (state.status === "error" || state.status === "unavailable" ? state.message : "")
  const invalid = Boolean(problem)
  const resendError = resend.status === "error" || resend.status === "unavailable" ? resend.message : ""
  return (
    <FieldGroup className="gap-4">
      <form {...form} action={action} onSubmit={check} aria-busy={pending}>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={intentNext(intent)} />
        <FieldGroup>
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor="email-gate-code">Code</FieldLabel>
            <Input id="email-gate-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12} placeholder="123456" required autoFocus disabled={pending} aria-invalid={invalid} aria-describedby={invalid ? "email-gate-code-message" : "email-gate-code-note"} className="font-mono tracking-[0.3em] tabular-nums" />
            {invalid ? <FieldError id="email-gate-code-message">{problem}</FieldError>
              : <FieldDescription id="email-gate-code-note" className="text-xs">Or tap the link in the email. This page will carry on by itself.</FieldDescription>}
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? <><Spinner aria-hidden="true" />Checking…</> : "Continue"}
          </Button>
        </FieldGroup>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Button type="button" variant="link" size="sm" className="h-auto max-md:h-auto px-0 text-muted-foreground" onClick={onChangeEmail} disabled={pending}>Use a different email</Button>
        <form action={resendAction}>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={intentNext(intent)} />
          <Button type="submit" variant="link" size="sm" className="h-auto max-md:h-auto px-0" disabled={resending || pending || seconds > 0}>
            {resending ? "Sending…" : seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}
          </Button>
        </form>
      </div>
      {resendError ? <FieldError>{resendError}</FieldError> : null}
    </FieldGroup>
  )
}

function FinishingStep({ label, failed, onRetry }: { label: string; failed: boolean; onRetry: () => void }) {
  if (failed)
    return (
      <div className="flex flex-col gap-3" role="alert">
        <p className="text-sm text-muted-foreground">You’re signed in, but your workspace isn’t ready yet.</p>
        <Button type="button" onClick={onRetry}>Retry</Button>
      </div>
    )
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Spinner aria-hidden="true" />{label}
    </p>
  )
}

/**
 * Lives inside WorkspaceProvider (which remounts per signed-in identity) and
 * finishes the visitor's original action once the new workspace is available:
 * from this tab's dialog, or from an intent left by another tab or an OAuth return.
 */
export function EmailGateRunner() {
  const gate = useEmailGate()
  const workspace = useWorkspace()
  const { account } = useAccount()
  const router = useRouter()
  const running = useRef(false)
  const { finishing, complete, setServiceRequest } = gate
  useEffect(() => {
    if (!workspace.identity || running.current || account.status !== "signed-in") return
    const stored = claimEmailGateIntent(storage())
    const target = finishing ?? (stored ? { intent: stored, newAccount: false } : null)
    if (!target) return
    running.current = true
    const label = workspaceLabel(account.workspace.name)
    void (async () => {
      // Child effects run before WorkspaceProvider's own: wait a task so it has
      // scoped itself to the new identity before mutating.
      await new Promise((resolve) => setTimeout(resolve, 0))
      const { intent, newAccount } = target
      // A brand-new, personal workspace can take this device's old saves without asking.
      // Existing (possibly shared) workspaces keep the explicit import prompt.
      const deviceSaves = readTenderBookmarks(browserBookmarkStorage())
      if (newAccount && deviceSaves.length) {
        const results = await workspace.importBids(deviceSaves).catch(() => [])
        acknowledgeGuestImport(browserBookmarkStorage(), results, true)
        window.dispatchEvent(new Event(BOOKMARK_CHANGE_EVENT))
      }
      if (intent.kind === "save") {
        const result = await workspace.save(intent.ocid)
        if (!result.ok) toast.error(result.message, { action: { label: "Retry", onClick: () => void workspace.save(intent.ocid) } })
        else {
          track("action_done", { surface: "save" })
          // Straight on to the form they pressed. The bid is saved, so Back leads there.
          if (intent.document && result.bid) return window.location.assign(fillInHref({ bidId: result.bid.id, documentId: intent.document }))
          toast.success(`Saved to ${label}`, {
            description: newAccount ? "Your workspace is ready. Add your name any time in Settings." : undefined,
            action: { label: "View", onClick: () => router.push(result.bid ? `/workspace?bid=${result.bid.id}` : "/workspace") },
          })
        }
      } else if (intent.kind === "service") {
        // This tab's dialog sends what the visitor typed straight away. Signed in
        // elsewhere (another tab, Google): open the form ready to press Request.
        setServiceRequest({ slug: intent.slug, send: finishing?.intent === intent })
        if (window.location.pathname !== intentNext(intent)) router.push(intentNext(intent))
      } else {
        track("action_done", { surface: "sign-in" })
        router.push(intentNext(intent))
      }
      complete()
    })()
  }, [workspace, account, finishing, complete, setServiceRequest, router])
  return null
}
