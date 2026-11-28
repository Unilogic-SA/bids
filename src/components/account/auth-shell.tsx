import Image from "next/image"
import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"

const COVER =
  "https://images.unsplash.com/photo-1506787497326-c2736dde1bef?q=85&w=2400&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"

// One layout for every account page: brand row, centred form, desktop cover.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center md:justify-start">
          <BrandLogo />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">{children}</div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <Image src={COVER} alt="" fill sizes="50vw" className="object-cover" priority />
      </div>
    </main>
  )
}
