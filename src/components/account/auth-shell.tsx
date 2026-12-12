import Link from "next/link"
import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"
import { FieldDescription } from "@/components/ui/field"

// One centred 400px card on a gray page, shared by sign-in and sign-up.
// Inside it, inputs and full-size buttons are 40px tall and buttons run full
// width (the password eye and link buttons keep their own size).
// On phones the card frame drops away and the form fills a plain page, like an app.
const AUTH_CARD =
  "w-full rounded-xl border bg-card p-6 text-card-foreground shadow-2xs max-sm:rounded-none max-sm:border-0 max-sm:p-0 max-sm:shadow-none md:p-8 [&_[data-slot=button][data-size=default]]:h-10 [&_[data-slot=button][data-size=default]]:w-full [&_[data-slot=input-group]]:h-10 [&_[data-slot=input]]:h-10"

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-gray-50 px-4 py-10 max-sm:justify-start max-sm:gap-8 max-sm:bg-card max-sm:px-5 max-sm:pt-12 dark:bg-background">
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
