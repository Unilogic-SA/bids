import { AUTH_CONTROLS } from "@/components/account/auth-shell"
import { IconAlertCircle } from "@tabler/icons-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminCodeForm } from "@/components/admin/admin-code-form"
import { AdminFactorSetupFlow } from "@/components/admin/admin-factor-setup"
import { AdminLoginForm } from "@/components/admin-login-form"
import { BrandLogo } from "@/components/brand-logo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getAdminAccess, getSafeAdminNextPath } from "@/lib/admin/auth"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

type AdminLoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const params = await searchParams
  const next = getSafeAdminNextPath(getFirstParam(params.next))
  const access = await getAdminAccess()

  if (access.ok) {
    redirect(next)
  }

  const error = getFirstParam(params.error)
  const step = access.reason === "needs-code" ? "code" : access.reason === "needs-setup" ? "setup" : "password"

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/50 p-6 md:p-10">
      <BrandLogo />
      <Card className={`w-full max-w-sm ${AUTH_CONTROLS}`}>
        <CardHeader>
          <CardTitle className="text-xl">Admin sign-in</CardTitle>
          <CardDescription>
            {step === "code"
              ? "Enter the 6-digit code from your authenticator app."
              : step === "setup"
                ? "Set up an authenticator app. You'll enter a code from it each time you sign in."
                : "Sign in with your email and password."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && step === "password" ? <LoginErrorAlert /> : null}
          {step === "code" ? <AdminCodeForm next={next} /> : null}
          {step === "setup" ? <AdminFactorSetupFlow next={next} /> : null}
          {step === "password" ? <AdminLoginForm defaultEmail="" next={next} /> : null}
        </CardContent>
      </Card>
    </main>
  )
}

function LoginErrorAlert() {
  return (
    <Alert variant="destructive">
      <IconAlertCircle />
      <AlertDescription>That sign-in didn&apos;t work. Try again with your email and password.</AlertDescription>
    </Alert>
  )
}

function getFirstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}
