"use client"

import { unstable_rethrow } from "next/navigation"
import { useState, useTransition } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { signOutAdmin, verifyAdminCode } from "@/lib/admin/actions"

/** Step two of admin sign-in: one 6-digit code from the authenticator app. */
export function AdminCodeForm({ next }: { next: string }) {
  const [message, setMessage] = useState("")
  const [pending, startTransition] = useTransition()

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const code = String(new FormData(event.currentTarget).get("code") || "")
        setMessage("")
        startTransition(async () => {
          const result = await verifyAdminCode({ code, next }).catch(codeOffline)
          if (result && !result.ok) setMessage(result.message)
        })
      }}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(message)}>
          <FieldLabel htmlFor="admin-code">Code</FieldLabel>
          <TotpInput id="admin-code" invalid={Boolean(message)} disabled={pending} />
          {message ? <FieldError>{message}</FieldError> : null}
        </Field>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Continue
        </Button>
        <Button type="button" variant="ghost" className="w-full" disabled={pending} onClick={() => startTransition(() => signOutAdmin())}>
          Use another account
        </Button>
      </FieldGroup>
    </form>
  )
}

/** A code that never reached the server. A redirect is how a right code answers, so it goes on. */
export function codeOffline(error: unknown) {
  unstable_rethrow(error)
  return { ok: false as const, message: "That didn't go through. Check your connection and try again." }
}

export function TotpInput({ id, invalid, disabled }: { id: string; invalid?: boolean; disabled?: boolean }) {
  return (
    <Input
      id={id}
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]{6,7}"
      maxLength={7}
      placeholder="123456"
      className="font-mono tracking-widest"
      aria-invalid={invalid}
      disabled={disabled}
      required
      autoFocus
    />
  )
}

export function AdminFormMessage({ message }: { message: string }) {
  if (!message) return null
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}
