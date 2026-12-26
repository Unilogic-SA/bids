"use client"

// Built from shadcn login-01; shares AuthShell with sign-up. See docs/authentication.md.
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { EMAIL_RULE, useFieldErrors } from "@/hooks/use-field-errors"
import { signInCustomer } from "@/lib/auth/actions"
import { initialCustomerActionState, unansweredCustomerAction } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { authPageHref } from "@/lib/auth/redirects"
import { SocialSignIn, useSocialSignIn } from "./social-sign-in"
import { useEmailGate } from "./email-gate"
import { callbackNotice } from "./auth-callback-notice"
import { AuthNotice, ConfirmationNotice, ContinueBrowsing, PasswordControl, SessionControls, WorkspaceRetry } from "./auth-controls"

export function LoginForm({ next, configured, error = "", reason = "" }: { next: string; configured: boolean; error?: string; reason?: string }) {
  const [state, action, pending] = useAccountAction(signInCustomer, initialCustomerActionState, unansweredCustomerAction)
  const social = useSocialSignIn()
  const { requestAccount } = useEmailGate()
  const [editing, setEditing] = useState(false)
  const { errors, check, form } = useFieldErrors({ email: EMAIL_RULE, password: "Enter your password." })
  const wrong = Object.keys(errors).length > 0
  // The answer from the last try gives way to a problem on the page itself.
  const refused = state.status === "error" && !wrong
  const busy = pending || social.pending
  const notice = callbackNotice(error, reason)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Welcome back</h1>
        <p className="text-sm text-balance text-muted-foreground">Sign in to your saved tenders and bids.</p>
      </div>
      <div>
          {state.status === "confirmation" && !editing && !busy ? <ConfirmationNotice state={state} next={next} onEdit={() => setEditing(true)} /> : (
            <FieldGroup>
              {!configured ? <AuthNotice state={{ status: "unavailable", email: "", message: "Account access is temporarily unavailable. You can continue browsing." }} />
                : notice && !state.message && !social.pending ? <AuthNotice state={notice} id="callback-message" /> : null}
              <SocialSignIn social={social} next={next} mode="sign-in" disabled={busy || !configured} />
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card max-sm:*:data-[slot=field-separator-content]:bg-background">or with email</FieldSeparator>
              <form {...form} action={action} aria-busy={busy} onSubmit={(event) => { if (check(event)) setEditing(false) }}>
                <input type="hidden" name="next" value={next} />
                <FieldGroup>
                  {configured && !wrong ? <AuthNotice state={state} /> : null}
                  <Field data-invalid={refused || Boolean(errors.email)}>
                    <FieldLabel htmlFor="login-email">Email</FieldLabel>
                    <Input id="login-email" className="bg-card" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={refused || Boolean(errors.email)} aria-describedby={errors.email ? "login-email-error" : state.message ? "auth-message" : undefined} />
                    {errors.email ? <FieldError id="login-email-error">{errors.email}</FieldError> : null}
                  </Field>
                  <Field data-invalid={refused || Boolean(errors.password)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <FieldLabel htmlFor="login-password">Password</FieldLabel>
                      <Link href={authPageHref("/forgot-password", next)} className="ml-auto inline-block text-xs link-alone">Forgot your password?</Link>
                    </div>
                    <PasswordControl id="login-password" autoComplete="current-password" disabled={busy || !configured} invalid={refused || Boolean(errors.password)} describedBy={errors.password ? "login-password-error" : state.message ? "auth-message" : undefined} />
                    {errors.password ? <FieldError id="login-password-error">{errors.password}</FieldError> : null}
                  </Field>
                  <Field className="gap-2">
                    <Button type="submit" disabled={busy || !configured}>{pending ? "Signing in…" : "Sign in"}</Button>
                    <Button type="button" variant="ghost" disabled={busy || !configured} onClick={(event) => requestAccount({ kind: "sign-in", next }, event.currentTarget.form?.querySelector<HTMLInputElement>("#login-email")?.value)}>Email me a sign-in code</Button>
                  </Field>
                </FieldGroup>
              </form>
              <FieldDescription className="text-center text-sm">Don’t have an account? <Link href={authPageHref("/sign-up", next)}>Create account</Link></FieldDescription>
              <ContinueBrowsing next={next} />
            </FieldGroup>
          )}
          {(error === "workspace" || state.status === "unavailable" && state.email) ? <div className="mt-5"><WorkspaceRetry next={next} /></div> : null}
          <SessionControls next={next} />
      </div>
    </div>
  )
}
