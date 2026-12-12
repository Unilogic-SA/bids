"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { AdminFactorSetupFlow } from "@/components/admin/admin-factor-setup"
import { Button } from "@/components/ui/button"
import { removeAdminFactor, signOutOtherAdminSessions } from "@/lib/admin/actions"

type Factor = { id: string; createdAt: string }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export function AdminSecurity({ factors }: { factors: Factor[] }) {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [notice, setNotice] = useState("")
  const [pending, startTransition] = useTransition()

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="authenticators-heading">
        <h3 id="authenticators-heading" className="font-heading text-base font-medium">
          Authenticator apps
        </h3>
        <ul className="divide-y rounded-lg border">
          {factors.map((factor, index) => (
            <li key={factor.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Device {index + 1}</p>
                <p className="text-xs text-muted-foreground">Added {dateFormat.format(new Date(factor.createdAt))}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={pending || factors.length < 2}
                title={factors.length < 2 ? "Add another device before you remove this one" : undefined}
                onClick={() => {
                  if (!window.confirm("Remove this authenticator? Its codes will stop working for admin.")) return
                  setMessage("")
                  setNotice("")
                  startTransition(async () => {
                    const result = await removeAdminFactor({ factorId: factor.id })
                    if (!result.ok) setMessage(result.message)
                    else router.refresh()
                  })
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
        <AdminFactorSetupFlow startLabel="Add a second device" />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="sessions-heading">
        <h3 id="sessions-heading" className="font-heading text-base font-medium">
          Other devices
        </h3>
        <p className="text-sm text-muted-foreground">Signs this account out everywhere except here, including the customer app.</p>
        <div>
          <Button
            type="button"
            disabled={pending}
            onClick={() => {
              setMessage("")
              setNotice("")
              startTransition(async () => {
                const result = await signOutOtherAdminSessions()
                if (!result.ok) setMessage(result.message)
                else setNotice("Every other device is signed out.")
              })
            }}
          >
            Sign out other devices
          </Button>
        </div>
      </section>

      <p role="status" aria-live="polite" className={message ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {message || notice}
      </p>
    </div>
  )
}
