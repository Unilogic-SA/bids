import { AuthShell } from "@/components/account/auth-shell"
import type { Metadata } from "next"
import { ForgotPasswordForm } from "@/components/account/recovery-form"
import { getSafePublicNextPath } from "@/lib/auth/redirects"
import { hasCustomerAuthConfiguration } from "@/lib/auth/configuration"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false } }
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams
  const configured = hasCustomerAuthConfiguration() && Boolean(process.env.CUSTOMER_AUTH_RECOVERY_SECRET && Buffer.byteLength(process.env.CUSTOMER_AUTH_RECOVERY_SECRET) >= 32)
  return <AuthShell><ForgotPasswordForm next={getSafePublicNextPath(next)} configured={configured} expired={error === "expired"} /></AuthShell>
}
