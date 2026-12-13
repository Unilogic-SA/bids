import type { Metadata } from "next"

import { AdminSecurity } from "@/components/admin/admin-security"
import { AdminPage } from "@/components/admin/parts"
import { requireAdminSession } from "@/lib/admin/auth"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Security", robots: NOINDEX }

export default async function AdminSecurityPage() {
  const { user } = await requireAdminSession("/admin/security")
  const factors = (user.factors ?? [])
    .filter((factor) => factor.factor_type === "totp" && factor.status === "verified")
    .map((factor) => ({ id: factor.id, createdAt: factor.created_at }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  return (
    <AdminPage title="Security" description="Admin needs your password and a code from an authenticator app. Set up a second device so a lost phone doesn't lock you out.">
      <AdminSecurity factors={factors} />
    </AdminPage>
  )
}
