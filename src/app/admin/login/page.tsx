import { AuthShell } from "@/components/account/auth-shell"
import { IconAlertCircle } from "@tabler/icons-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminCodeForm } from "@/components/admin/admin-code-form"
import { AdminFactorSetupFlow } from "@/components/admin/admin-factor-setup"
import { AdminLoginForm } from "@/components/admin-login-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
    <AuthShell terms={false}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-xl font-semibold tracking-tight">Admin sign-in</h1>
          <p className="text-sm text-balance text-muted-foreground">
            {step === "code"
              ? "Enter the 6-digit code from your authenticator app."
              : step === "setup"
                ? "Set up an authenticator app. You'll enter a code from it each time you sign in."
                : "Sign in with your email and password."}
          </p>
        </div>
          {error && step === "password" ? <LoginErrorAlert /> : null}
          {step === "code" ? <AdminCodeForm next={next} /> : null}
          {step === "setup" ? <AdminFactorSetupFlow next={next} /> : null}
          {step === "password" ? <AdminLoginForm defaultEmail="" next={next} /> : null}
      </div>
    </AuthShell>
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
