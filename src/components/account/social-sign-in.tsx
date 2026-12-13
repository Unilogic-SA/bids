"use client"

// Social sign-in from shadcn login-04: one full-width Google button. It stays in
// the app's outline style; only the logo carries brand colour, and the logo is
// Google's unaltered multicolour "G".
import { type ComponentProps } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signInCustomerWithGoogle } from "@/lib/auth/actions"
import { initialCustomerActionState, unansweredCustomerAction } from "@/lib/auth/account-state"
import { useAccountAction } from "@/lib/auth/use-account-action"
import { AuthNotice } from "./auth-controls"

export function GoogleLogo(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.27 6.61l4.01 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  )
}

export function useSocialSignIn() {
  const [google, googleAction, googlePending] = useAccountAction(signInCustomerWithGoogle, initialCustomerActionState, unansweredCustomerAction)
  return { google, googleAction, googlePending, pending: googlePending }
}

export function SocialSignIn({ social, next, mode, disabled }: { social: ReturnType<typeof useSocialSignIn>; next: string; mode: "sign-in" | "sign-up"; disabled: boolean }) {
  const verb = mode === "sign-in" ? "Sign in" : "Continue"
  const message = social.google
  return (
    <div className="flex flex-col gap-2">
      <AuthNotice state={message} id="social-message" />
      <form action={social.googleAction}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="outline" className="w-full" disabled={disabled} aria-busy={social.googlePending} aria-describedby={message.message ? "social-message" : undefined}>
          {social.googlePending ? <Spinner aria-hidden="true" /> : <GoogleLogo />}
          {verb} with Google
        </Button>
      </form>
    </div>
  )
}
