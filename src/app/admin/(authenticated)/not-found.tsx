import Link from "next/link"
import { IconFileUnknown } from "@tabler/icons-react"

import { AdminEmpty, AdminPage } from "@/components/admin/parts"
import { Button } from "@/components/ui/button"

export default function AdminNotFound() {
  return (
    <AdminPage title="Not found">
      <AdminEmpty
        icon={IconFileUnknown}
        title="There's nothing here"
        action={
          <Button asChild>
            <Link href="/admin">Go to Home</Link>
          </Button>
        }
      >
        It may have been deleted, or the link is wrong.
      </AdminEmpty>
    </AdminPage>
  )
}
