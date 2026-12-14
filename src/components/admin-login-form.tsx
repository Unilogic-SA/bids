"use client"

import { IconAlertCircle } from "@tabler/icons-react"
import { useActionState } from "react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  type AdminLoginState,
  signInAdmin,
} from "@/lib/admin/actions"

const initialAdminLoginState: AdminLoginState = {
  status: "idle",
  message: "",
  email: "",
}

type AdminLoginFormProps = {
  defaultEmail: string
  next: string
}

export function AdminLoginForm({ defaultEmail, next }: AdminLoginFormProps) {
  const [state, formAction, isPending] = useActionState(signInAdmin, {
    ...initialAdminLoginState,
    email: defaultEmail,
  })
  const isInvalid = state.status === "error"
  const isFieldError = isInvalid && state.message.startsWith("Enter your")
  const emailValue = state.email || defaultEmail

  return (
    <form action={formAction}>
      <input type="hidden" name="next" value={next} />
      <FieldGroup>
        {state.message && !isFieldError ? (
          <Alert variant="destructive">
            <IconAlertCircle />
            <AlertTitle>Sign-in failed</AlertTitle>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={isInvalid}>
          <FieldLabel htmlFor="admin-email">Email</FieldLabel>
          <Input
            id="admin-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            defaultValue={emailValue}
            aria-invalid={isInvalid}
            required
          />
          {isFieldError ? <FieldError>{state.message}</FieldError> : null}
        </Field>

        <Field data-invalid={isFieldError}>
          <FieldLabel htmlFor="admin-password">Password</FieldLabel>
          <Input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={isFieldError}
            required
          />
        </Field>

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Continue
        </Button>
      </FieldGroup>
    </form>
  )
}
