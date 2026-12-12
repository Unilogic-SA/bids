import Link from "next/link"
import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"
import { FieldDescription } from "@/components/ui/field"

// One centred 400px card on a gray page, shared by sign-in, sign-up and password recovery.
// Inside it, inputs and full-size buttons are 40px tall and buttons run full
// width (the password eye and link buttons keep their own size).
// On phones the card frame drops away and the form fills a plain page, like an app.
/** Auth-form control sizing, shared with the admin sign-in so every sign-in form matches. */
export const AUTH_CONTROLS =
  "[&_[data-slot=button][data-size=default]]:h-10 [&_[data-slot=button][data-size=default]]:w-full [&_[data-slot=input-group]]:h-10 [&_[data-slot=input]]:h-10"
const AUTH_CARD = `w-full rounded-xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10 max-sm:rounded-none max-sm:p-0 max-sm:ring-0 md:p-8 ${AUTH_CONTROLS}`

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/50 px-4 py-10 max-sm:justify-start max-sm:gap-8 max-sm:bg-card max-sm:px-5 max-sm:pt-12">
      <BrandLogo />
      <div className="flex w-full max-w-[400px] flex-col gap-6">
        <div className={AUTH_CARD}>{children}</div>
        <FieldDescription className="px-6 text-center">
          By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
        </FieldDescription>
      </div>
    </main>
  )
}
