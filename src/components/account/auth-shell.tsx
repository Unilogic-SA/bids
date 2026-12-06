import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"
import { Card, CardContent } from "@/components/ui/card"
import { FieldDescription } from "@/components/ui/field"

const COVER =
  "https://images.unsplash.com/photo-1506787497326-c2736dde1bef?q=85&w=1200&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"

// Built from shadcn login-04: one card, form beside a cover image on desktop,
// form alone on phones. Shared by sign-in and sign-up.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <BrandLogo />
      <div className="flex w-full max-w-sm flex-col gap-6 md:max-w-3xl">
        <Card className="p-0">
          <CardContent className="grid p-0 md:grid-cols-2">
            <div className="p-6 md:p-8">{children}</div>
            <div className="relative hidden bg-muted md:block">
              <Image src={COVER} alt="" fill sizes="384px" className="object-cover dark:brightness-[0.3] dark:grayscale" priority />
            </div>
          </CardContent>
        </Card>
        <FieldDescription className="px-6 text-center">
          By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
        </FieldDescription>
      </div>
    </main>
  )
}
