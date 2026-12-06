"use client"

// Social sign-in sits above the email form because most new accounts use it.
// Colours follow each provider's published button rules: Google's light/dark
// themes (fill, 1px stroke, text) and Facebook's official "f" in #1877F2.
// See docs/authentication.md#social-sign-in.
import { useActionState, type ComponentProps } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signInCustomerWithFacebook, signInCustomerWithGoogle } from "@/lib/auth/actions"
import { initialCustomerActionState } from "@/lib/auth/account-state"
import { AuthNotice } from "./auth-controls"

/** Official multicolour Google "G". Do not recolour (Google branding guidelines). */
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

/** Official Facebook "f" mark in Facebook blue with the white letterform. */
export function FacebookLogo(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
      <path fill="#fff" d="m16.67 15.56.53-3.49h-3.33V9.81c0-.96.47-1.89 1.96-1.89h1.5V4.95s-1.37-.24-2.68-.24c-2.74 0-4.54 1.68-4.54 4.7v2.66H7.08v3.49h3.05V24a12.1 12.1 0 0 0 3.74 0v-8.44h2.8Z" />
    </svg>
  )
}

// Google light theme: #FFFFFF fill, #747775 stroke, #1F1F1F text.
// Google dark theme: #131314 fill, #8E918F stroke, #E3E3E3 text.
// Facebook shares the same neutral surface so the pair reads as one group.
const providerButton =
  "h-10 w-full gap-2.5 rounded-md border-[#747775] bg-white pr-3 pl-3 text-sm font-medium text-[#1F1F1F] shadow-none hover:bg-[#F8F9FA] hover:text-[#1F1F1F] focus-visible:border-[#747775] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1E1F20] dark:hover:text-[#E3E3E3] [&_svg]:size-[18px]"

export function useSocialSignIn() {
  const [google, googleAction, googlePending] = useActionState(signInCustomerWithGoogle, initialCustomerActionState)
  const [facebook, facebookAction, facebookPending] = useActionState(signInCustomerWithFacebook, initialCustomerActionState)
  return { google, googleAction, googlePending, facebook, facebookAction, facebookPending, pending: googlePending || facebookPending }
}

export function SocialSignIn({ social, next, mode, disabled }: { social: ReturnType<typeof useSocialSignIn>; next: string; mode: "sign-in" | "sign-up"; disabled: boolean }) {
  const verb = mode === "sign-in" ? "Sign in" : "Sign up"
  const providers = [
    { id: "google", label: "Google", Logo: GoogleLogo, action: social.googleAction, pending: social.googlePending },
    { id: "facebook", label: "Facebook", Logo: FacebookLogo, action: social.facebookAction, pending: social.facebookPending },
  ] as const
  return (
    <div className="flex flex-col gap-2.5">
      <AuthNotice state={social.google.message ? social.google : social.facebook} id="social-message" />
      {providers.map(({ id, label, Logo, action, pending }) => (
        <form key={id} action={action}>
          <input type="hidden" name="next" value={next} />
          <Button type="submit" variant="outline" className={providerButton} disabled={disabled} aria-busy={pending} aria-describedby={social.google.message || social.facebook.message ? "social-message" : undefined}>
            {pending ? <Spinner aria-label={`Continuing to ${label}`} /> : <Logo />}
            <span>{pending ? `Continuing to ${label}…` : `${verb} with ${label}`}</span>
          </Button>
        </form>
      ))}
    </div>
  )
}
