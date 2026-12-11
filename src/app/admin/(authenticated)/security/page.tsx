import type { Metadata } from "next"

import { AdminSecurity } from "@/components/admin/admin-security"
import { SiteHeader } from "@/components/site-header"
import { requireAdminSession } from "@/lib/admin/auth"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Security",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default async function AdminSecurityPage() {
  const { user } = await requireAdminSession("/admin/security")
  const factors = (user.factors ?? [])
    .filter((factor) => factor.factor_type === "totp" && factor.status === "verified")
    .map((factor) => ({ id: factor.id, createdAt: factor.created_at }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  return (
    <>
      <SiteHeader title="Security" />
      <div className="flex max-w-2xl flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">Security</h2>
          <p className="text-sm text-muted-foreground">
            Admin needs your password and a code from an authenticator app. Keep a second device set up so a lost phone doesn&apos;t
            lock you out.
          </p>
        </div>
        <AdminSecurity factors={factors} />
      </div>
    </>
  )
}
