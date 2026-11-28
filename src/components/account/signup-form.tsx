"use client"

// Built from shadcn signup-02; shares AuthShell with sign-in. See docs/authentication.md.
import Link from "next/link"
import { useActionState, useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signUpCustomer, signInCustomerWithGoogle } from "@/lib/auth/actions"
import { initialCustomerActionState } from "@/lib/auth/account-state"
import { authPageHref } from "@/lib/auth/redirects"
import { AuthNotice, ConfirmationNotice, ContinueBrowsing, GoogleSignOn, PasswordControl, WorkspaceRetry } from "./auth-controls"

export function SignupForm({ next, configured }: { next: string; configured: boolean }) {
  const [state, action, pending] = useActionState(signUpCustomer, initialCustomerActionState)
  const [google, googleAction, googlePending] = useActionState(signInCustomerWithGoogle, initialCustomerActionState)
  const [editing, setEditing] = useState(false)
  const busy = pending || googlePending
  if (state.status === "confirmation" && !editing && !busy) return <ConfirmationNotice state={state} next={next} onEdit={() => setEditing(true)} />
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm text-balance text-muted-foreground">Save tenders and prepare your bids in one workspace.</p>
      </div>
      <FieldGroup>
        {!configured ? <AuthNotice state={{ status: "unavailable", email: "", message: "Account creation is temporarily unavailable. You can continue browsing." }} /> : <><AuthNotice state={state} /><AuthNotice state={google} id="google-message" /></>}
        <GoogleSignOn next={next} action={googleAction} pending={googlePending} disabled={busy || !configured} label="Sign up with Google" />
        <FieldSeparator>or</FieldSeparator>
        <form action={action} onSubmit={() => setEditing(false)} aria-busy={busy}>
          <input type="hidden" name="next" value={next} />
          <FieldGroup>
            <Field data-invalid={state.status === "error"}>
              <FieldLabel htmlFor="signup-email">Email</FieldLabel>
              <Input id="signup-email" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={state.status === "error"} aria-describedby={state.message ? "auth-message" : "signup-email-note"} />
              <FieldDescription id="signup-email-note">We’ll send a link to confirm your email.</FieldDescription>
            </Field>
            <Field data-invalid={state.status === "error"}>
              <FieldLabel htmlFor="signup-password">Password</FieldLabel>
              <PasswordControl id="signup-password" autoComplete="new-password" minLength={8} disabled={busy || !configured} invalid={state.status === "error"} describedBy="signup-password-note" />
              <FieldDescription id="signup-password-note">At least 8 characters.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
              <PasswordControl id="confirm-password" name="confirm-password" autoComplete="new-password" minLength={8} disabled={busy || !configured} invalid={state.status === "error"} />
            </Field>
            <Button type="submit" disabled={busy || !configured}>{pending ? "Creating account…" : "Create account"}</Button>
          </FieldGroup>
        </form>
        <FieldDescription className="text-center">Already have an account? <Link href={authPageHref("/sign-in", next)}>Sign in</Link></FieldDescription>
        <ContinueBrowsing next={next} />
      </FieldGroup>
      {state.status === "unavailable" && state.email ? <WorkspaceRetry next={next} /> : null}
    </div>
  )
}
