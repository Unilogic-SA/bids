import { cookies } from "next/headers"
import type { ReactNode } from "react"

import { AdminShell } from "@/components/admin/admin-shell"
import { requireAdminSession } from "@/lib/admin/auth"

export default async function AuthenticatedAdminLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAdminSession()
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false"

  return (
    <AdminShell email={user.email || "Admin"} sidebarOpen={sidebarOpen}>
      {children}
    </AdminShell>
  )
}
