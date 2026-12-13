"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { AdminFormMessage, codeOffline, TotpInput } from "@/components/admin/admin-code-form"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { type AdminFactorSetup, confirmAdminFactorSetup, startAdminFactorSetup } from "@/lib/admin/actions"

type Started = Extract<AdminFactorSetup, { ok: true }>

/**
 * Sets up an authenticator: a QR code and the same key as text, then one code
 * to confirm. `next` is given on the login page (first setup); on the
 * Security page it is left out and the page refreshes instead.
 */
export function AdminFactorSetupFlow({ next, startLabel = "Set up authenticator" }: { next?: string; startLabel?: string }) {
  const router = useRouter()
  const [started, setStarted] = useState<Started | null>(null)
  const [message, setMessage] = useState("")
  const [codeMessage, setCodeMessage] = useState("")
  const [pending, startTransition] = useTransition()

  if (!started) {
    return (
      <div className="flex flex-col items-start gap-3">
        <AdminFormMessage message={message} />
        <Button
          type="button"
          className="w-full sm:w-auto"
          disabled={pending}
          onClick={() => {
            setMessage("")
            startTransition(async () => {
              const result = await startAdminFactorSetup().catch(codeOffline)
              if (result.ok) setStarted(result)
              else setMessage(result.message)
            })
          }}
        >
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {startLabel}
        </Button>
      </div>
    )
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const code = String(new FormData(event.currentTarget).get("code") || "")
        setCodeMessage("")
        startTransition(async () => {
          const result = await confirmAdminFactorSetup({ factorId: started.factorId, code, next }).catch(codeOffline)
          if (result && !result.ok) {
            setCodeMessage(result.message)
            return
          }
          setStarted(null)
          router.refresh()
        })
      }}
    >
      <p className="text-sm text-muted-foreground">
        Scan this code with an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password, then enter
        the 6-digit code it shows.
      </p>
      {/* A data URL SVG from Supabase; next/image adds nothing for it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={started.qrCode} alt="QR code for your authenticator app" width={176} height={176} className="size-44 rounded-md border bg-white p-2" />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="admin-factor-secret">Or type this key</FieldLabel>
          <code id="admin-factor-secret" className="rounded-md border bg-muted px-3 py-2 font-mono text-sm break-all select-all">
            {started.secret}
          </code>
          <FieldDescription>Keep it private. Anyone with this key can make your codes.</FieldDescription>
        </Field>
        <Field data-invalid={Boolean(codeMessage)}>
          <FieldLabel htmlFor="admin-factor-code">Code</FieldLabel>
          <TotpInput id="admin-factor-code" invalid={Boolean(codeMessage)} disabled={pending} />
          {codeMessage ? <FieldError>{codeMessage}</FieldError> : null}
        </Field>
        <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Confirm code
        </Button>
      </FieldGroup>
    </form>
  )
}
