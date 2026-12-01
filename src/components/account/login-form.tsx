"use client"

// Built from shadcn login-01; shares AuthShell with sign-up. See docs/authentication.md.
import Link from "next/link"
import { useActionState, useState } from "react"
import { IconBrandGoogle } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signInCustomer, signInCustomerWithGoogle } from "@/lib/auth/actions"
import { initialCustomerActionState } from "@/lib/auth/account-state"
import { authPageHref } from "@/lib/auth/redirects"
import { AuthNotice, ConfirmationNotice, ContinueBrowsing, PasswordControl, SessionControls, WorkspaceRetry } from "./auth-controls"

export function LoginForm({ next, configured, error = "" }: { next: string; configured: boolean; error?: string }) {
  const [state, action, pending] = useActionState(signInCustomer, initialCustomerActionState)
  const [google, googleAction, googlePending] = useActionState(signInCustomerWithGoogle, initialCustomerActionState)
  const [editing, setEditing] = useState(false)
  const busy = pending || googlePending
  const callbackMessage: Record<string, string> = { callback: "Google sign-in was cancelled or the link expired. Try again.", expired: "This confirmation link has expired. Sign in or request another confirmation.", configuration: "Account access is temporarily unavailable. You can continue browsing.", workspace: "Your account is signed in, but your workspace could not be prepared. Retry account setup or continue browsing." }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-balance text-muted-foreground">Sign in to your saved tenders and bids.</p>
      </div>
      <div>
          {state.status === "confirmation" && !editing && !busy ? <ConfirmationNotice state={state} next={next} onEdit={() => setEditing(true)} /> : (
            <form action={action} aria-busy={busy} onSubmit={() => setEditing(false)}>
              <input type="hidden" name="next" value={next} />
              <FieldGroup>
                {!configured ? <AuthNotice state={{ status: "unavailable", email: "", message: "Account access is temporarily unavailable. You can continue browsing." }} /> : <>
                  {callbackMessage[error] && !state.message ? <AuthNotice state={{ status: "error", email: "", message: callbackMessage[error] }} /> : null}
                  <AuthNotice state={state} /><AuthNotice state={google} id="google-message" />
                </>}
                <Field data-invalid={state.status === "error"}>
                  <FieldLabel htmlFor="login-email">Email</FieldLabel>
                  <Input id="login-email" className="bg-background" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={state.email} required disabled={busy || !configured} aria-invalid={state.status === "error"} aria-describedby={state.message ? "auth-message" : undefined} />
                </Field>
                <Field data-invalid={state.status === "error"}>
                  <div className="flex flex-wrap items-center gap-2">
                    <FieldLabel htmlFor="login-password">Password</FieldLabel>
                    <Link href={authPageHref("/forgot-password", next)} className="ml-auto inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot your password?</Link>
                  </div>
                  <PasswordControl id="login-password" autoComplete="current-password" disabled={busy || !configured} invalid={state.status === "error"} describedBy={state.message ? "auth-message" : undefined} />
                </Field>
                <Field>
                  <Button type="submit" disabled={busy || !configured}>{pending ? "Signing in…" : "Sign in"}</Button>
                </Field>
                <FieldSeparator className="my-1">Or continue with</FieldSeparator>
                <Field>
                  <Button variant="outline" type="submit" formAction={googleAction} formNoValidate disabled={busy || !configured}><IconBrandGoogle aria-hidden="true" />{googlePending ? "Continuing to Google…" : "Sign in with Google"}</Button>
                  <FieldDescription className="text-center">Don’t have an account? <Link href={authPageHref("/sign-up", next)}>Create account</Link></FieldDescription>
                </Field>
                <ContinueBrowsing next={next} />
              </FieldGroup>
            </form>
          )}
          {(error === "workspace" || state.status === "unavailable" && state.email) ? <div className="mt-5"><WorkspaceRetry next={next} /></div> : null}
          <SessionControls next={next} />
      </div>
    </div>
  )
}
