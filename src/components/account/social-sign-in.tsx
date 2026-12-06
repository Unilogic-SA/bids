"use client"

// Compact, side-by-side social sign-in from shadcn login-04. The buttons stay
// in the app's outline style; only the logos carry brand colour, and each logo
// is the provider's unaltered mark (Google's multicolour "G", Facebook's blue "f").
import { useActionState, type ComponentProps } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signInCustomerWithFacebook, signInCustomerWithGoogle } from "@/lib/auth/actions"
import { initialCustomerActionState } from "@/lib/auth/account-state"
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

export function FacebookLogo(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
      <path fill="#fff" d="m16.67 15.56.53-3.49h-3.33V9.81c0-.96.47-1.89 1.96-1.89h1.5V4.95s-1.37-.24-2.68-.24c-2.74 0-4.54 1.68-4.54 4.7v2.66H7.08v3.49h3.05V24a12.1 12.1 0 0 0 3.74 0v-8.44h2.8Z" />
    </svg>
  )
}

export function useSocialSignIn() {
  const [google, googleAction, googlePending] = useActionState(signInCustomerWithGoogle, initialCustomerActionState)
  const [facebook, facebookAction, facebookPending] = useActionState(signInCustomerWithFacebook, initialCustomerActionState)
  return { google, googleAction, googlePending, facebook, facebookAction, facebookPending, pending: googlePending || facebookPending }
}

export function SocialSignIn({ social, next, mode, disabled }: { social: ReturnType<typeof useSocialSignIn>; next: string; mode: "sign-in" | "sign-up"; disabled: boolean }) {
  const verb = mode === "sign-in" ? "Sign in" : "Sign up"
  const message = social.google.message ? social.google : social.facebook
  const providers = [
    { id: "google", label: "Google", Logo: GoogleLogo, action: social.googleAction, pending: social.googlePending },
    { id: "facebook", label: "Facebook", Logo: FacebookLogo, action: social.facebookAction, pending: social.facebookPending },
  ] as const
  return (
    <div className="flex flex-col gap-2">
      <AuthNotice state={message} id="social-message" />
      <div className="grid grid-cols-2 gap-2">
        {providers.map(({ id, label, Logo, action, pending }) => (
          <form key={id} action={action}>
            <input type="hidden" name="next" value={next} />
            <Button type="submit" variant="outline" className="w-full" disabled={disabled} aria-busy={pending} aria-describedby={message.message ? "social-message" : undefined}>
              {pending ? <Spinner aria-hidden="true" /> : <Logo />}
              <span className="sr-only">{verb} with </span>{label}
            </Button>
          </form>
        ))}
      </div>
    </div>
  )
}
