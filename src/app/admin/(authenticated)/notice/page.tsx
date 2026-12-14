import type { Metadata } from "next"

import { NoticeEditor } from "@/components/admin/notice-editor"
import { AdminPage, AdminProblem } from "@/components/admin/parts"
import { requireAdminSession } from "@/lib/admin/auth"
import type { NoticeKind } from "@/lib/notice/notice"
import { createServiceRoleClient } from "@/lib/supabase/server"

import { NOINDEX } from "../content/guides/shared"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Notice", robots: NOINDEX }

export default async function AdminNoticePage() {
  await requireAdminSession("/admin/notice")
  const { data, error } = await createServiceRoleClient().from("site_notice").select("enabled,kind,message,link").maybeSingle()
  if (error) console.error("site_notice_load_failed", { code: error.code })

  return (
    <AdminPage title="Notice" description="A short line at the top of the site, for an outage, some news or a special." className="flex-1">
      {error ? (
        <AdminProblem>The notice couldn&apos;t be loaded. Refresh the page.</AdminProblem>
      ) : (
        <NoticeEditor
          saved={{
            enabled: Boolean(data?.enabled),
            kind: (data?.kind as NoticeKind | undefined) ?? "update",
            message: (data?.message as string | undefined) ?? "",
            link: (data?.link as string | null | undefined) ?? "",
          }}
        />
      )}
    </AdminPage>
  )
}
