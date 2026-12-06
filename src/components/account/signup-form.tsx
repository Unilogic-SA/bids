"use client"

// Built from shadcn signup-02; shares AuthShell with sign-in. See docs/authentication.md.
import Link from "next/link"
import { useActionState, useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signUpCustomer } from "@/lib/auth/actions"
import { initialCustomerActionState, PASSWORD_RULE } from "@/lib/auth/account-state"
import { authPageHref } from "@/lib/auth/redirects"
import { SocialSignIn, useSocialSignIn } from "./social-sign-in"
import { callbackNotice } from "./auth-callback-notice"
import { AuthNotice, ConfirmationNotice, ContinueBrowsing, PasswordControl, WorkspaceRetry } from "./auth-controls"

export function SignupForm({ next, configured, error = "", reason = "" }: { next: string; configured: boolean; error?: string; reason?: string }) {
  const notice = callbackNotice(error, reason)
  const [state, action, pending] = useActionState(signUpCustomer, initialCustomerActionState)
  const social = useSocialSignIn()
  const [editing, setEditing] = useState(false)
  const busy = pending || social.pending
  if (state.status === "confirmation" && !editing && !busy) return <ConfirmationNotice state={state} next={next} onEdit={() => setEditing(true)} />
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm text-balance text-muted-foreground">Takes a minute. Complete your profile later.</p>
      </div>
      <FieldGroup>
        {!configured ? <AuthNotice state={{ status: "unavailable", email: "", message: "Account creation is temporarily unavailable. You can continue browsing." }} />
          : notice && !state.message && !social.pending ? <AuthNotice state={notice} id="callback-message" /> : null}
        <SocialSignIn social={social} next={next} mode="sign-up" disabled={busy || !configured} />
        <FieldSeparator>or sign up with email</FieldSeparator>
        <form action={action} onSubmit={() => setEditing(false)} aria-busy={busy}>
          <input type="hidden" name="next" value={next} />
          <FieldGroup>
            {configured ? <AuthNotice state={state} /> : null}
            <Field data-invalid={state.status === "error"}>
              <FieldLabel htmlFor="signup-email">Email</FieldLabel>
              <Input id="signup-email" className="bg-background" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={state.status === "error"} aria-describedby={state.message ? "auth-message" : undefined} />
              <FieldDescription>We’ll send a link to confirm your email.</FieldDescription>
            </Field>
            <Field data-invalid={state.status === "error"}>
              <FieldLabel htmlFor="signup-password">Password</FieldLabel>
              <PasswordControl id="signup-password" autoComplete="new-password" minLength={8} disabled={busy || !configured} invalid={state.status === "error"} describedBy="signup-password-note" />
              <FieldDescription id="signup-password-note">{PASSWORD_RULE}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
              <PasswordControl id="confirm-password" name="confirm-password" autoComplete="new-password" minLength={8} disabled={busy || !configured} invalid={state.status === "error"} />
            </Field>
            <Field><Button type="submit" variant="secondary" disabled={busy || !configured}>{pending ? "Creating account…" : "Create account with email"}</Button></Field>
          </FieldGroup>
        </form>
        <FieldDescription className="text-center">Already have an account? <Link href={authPageHref("/sign-in", next)}>Sign in</Link></FieldDescription>
        <ContinueBrowsing next={next} />
      </FieldGroup>
      {state.status === "unavailable" && state.email ? <WorkspaceRetry next={next} /> : null}
    </div>
  )
}
