import type { ReactNode } from "react"

import { BrandLogo } from "@/components/brand-logo"

// One layout for every account page: brand row and a single centred column.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col gap-4 bg-background p-6 md:p-10">
      <div className="flex justify-center md:justify-start">
        <BrandLogo />
      </div>
      <div className="flex flex-1 items-center justify-center pb-10">
        <div className="w-full max-w-xs">{children}</div>
      </div>
    </main>
  )
}
