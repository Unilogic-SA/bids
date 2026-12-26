import Link from "next/link"
import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"
import { FieldDescription } from "@/components/ui/field"

// One centred 400px card on the page background, shared by sign-in, sign-up and
// password recovery. Inside it, full-size buttons run full width.
// On phones the card frame drops away and the form fills a plain page, like an app.
const AUTH_CONTROLS = "[&_[data-slot=button][data-size=default]]:w-full"
const AUTH_CARD = `w-full rounded-xl bg-card p-6 text-card-foreground ring-1 ring-border max-sm:rounded-none max-sm:p-0 max-sm:ring-0 md:p-8 ${AUTH_CONTROLS}`

export function AuthShell({ children, terms = true }: { children: ReactNode; terms?: boolean }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 py-10 max-sm:justify-start max-sm:gap-8 max-sm:pt-12">
      <BrandLogo />
      <div className="flex w-full max-w-[400px] flex-col gap-6">
        <div className={AUTH_CARD}>{children}</div>
        {terms ? (
          <FieldDescription className="px-6 text-center">
            By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
          </FieldDescription>
        ) : null}
      </div>
    </main>
  )
}
