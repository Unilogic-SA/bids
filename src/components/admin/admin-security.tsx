"use client"

import { IconDeviceMobile } from "@tabler/icons-react"

import { AdminFactorSetupFlow } from "@/components/admin/admin-factor-setup"
import { Button } from "@/components/ui/button"
import { removeAdminFactor, signOutOtherAdminSessions } from "@/lib/admin/actions"
import { cn } from "@/lib/utils"
import { Confirm } from "./confirm"
import { ADMIN_CARD, AdminSection } from "./parts"
import { useAdminAction } from "./use-admin-action"

type Factor = { id: string; createdAt: string }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })

export function AdminSecurity({ factors }: { factors: Factor[] }) {
  const { pending, run } = useAdminAction()
  const only = factors.length < 2

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <AdminSection title="Authenticator apps">
        <div className={cn(ADMIN_CARD, "divide-y")}>
          <ul className="divide-y">
            {factors.map((factor, index) => (
              <li key={factor.id} className="flex items-center gap-3 px-4 py-3">
                <IconDeviceMobile aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" stroke={1.5} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">Device {index + 1}</p>
                  <p className="text-xs text-muted-foreground">Added {dateFormat.format(new Date(factor.createdAt))}</p>
                </div>
                {only ? null : (
                  <Confirm
                    title={`Remove device ${index + 1}?`}
                    description="Its codes stop working for admin. Your other device keeps working."
                    confirm="Remove"
                    cancel="Keep it"
                    onConfirm={() => run(() => removeAdminFactor({ factorId: factor.id }), { done: "Device removed" })}
                  >
                    <Button type="button" variant="outline" size="sm" disabled={pending}>
                      Remove
                    </Button>
                  </Confirm>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 p-4">
            {only ? <p className="text-sm text-muted-foreground">You have one device. Add another before you can remove this one.</p> : null}
            <AdminFactorSetupFlow startLabel={only ? "Add a second device" : "Add another device"} />
          </div>
        </div>
      </AdminSection>

      <AdminSection title="Other devices">
        <div className={cn(ADMIN_CARD, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6")}>
          <p className="text-sm text-muted-foreground">Signs you out everywhere except here, including the customer app.</p>
          <Confirm
            title="Sign out other devices?"
            description="You'll need your password and a code to sign in on them again."
            confirm="Sign them out"
            destructive={false}
            onConfirm={() => run(() => signOutOtherAdminSessions(), { done: "Every other device is signed out" })}
          >
            <Button type="button" variant="outline" disabled={pending} className="shrink-0 max-sm:self-start">
              Sign out other devices
            </Button>
          </Confirm>
        </div>
      </AdminSection>
    </div>
  )
}
