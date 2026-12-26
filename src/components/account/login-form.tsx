"use client"

// Built from shadcn login-01; shares AuthShell with sign-up. See docs/authentication.md.
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
              <form action={action} aria-busy={busy} onSubmit={() => setEditing(false)}>
                <input type="hidden" name="next" value={next} />
                <FieldGroup>
                  {configured ? <AuthNotice state={state} /> : null}
                  <Field data-invalid={state.status === "error"}>
                    <FieldLabel htmlFor="login-email">Email</FieldLabel>
                    <Input id="login-email" className="bg-card" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={state.status === "error"} aria-describedby={state.message ? "auth-message" : undefined} />
                  </Field>
                  <Field data-invalid={state.status === "error"}>
                    <div className="flex flex-wrap items-center gap-2">
                      <FieldLabel htmlFor="login-password">Password</FieldLabel>
                      <Link href={authPageHref("/forgot-password", next)} className="ml-auto inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot your password?</Link>
                    </div>
                    <PasswordControl id="login-password" autoComplete="current-password" disabled={busy || !configured} invalid={state.status === "error"} describedBy={state.message ? "auth-message" : undefined} />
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
