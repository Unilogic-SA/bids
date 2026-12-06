import type { Metadata } from "next"
import { AuthShell } from "@/components/account/auth-shell"
import { LoginForm } from "@/components/account/login-form"
import { getSafePublicNextPath } from "@/lib/auth/redirects"
import { hasCustomerAuthConfiguration } from "@/lib/auth/configuration"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } }

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reason?: string }> }) {
  const { next, error, reason } = await searchParams
  return (
    <AuthShell>
      <LoginForm next={getSafePublicNextPath(next)} configured={hasCustomerAuthConfiguration()} error={error} reason={reason} />
    </AuthShell>
  )
}
