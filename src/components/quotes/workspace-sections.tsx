"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/components/account/account-provider"

/** Bids / Quotes switch for workspaces that have quotes turned on. */
export function WorkspaceSections() {
  const { account } = useAccount()
  const pathname = usePathname()
  if (account.status !== "signed-in" || !account.workspace.quotesEnabled) return null
  const quotes = pathname.startsWith("/workspace/quotes")
  return (
    <nav aria-label="Workspace sections" className="flex items-center gap-1">
      <Button asChild size="sm" variant={quotes ? "ghost" : "secondary"} className="h-9 sm:h-7">
        <Link href="/workspace" aria-current={quotes ? undefined : "page"}>
          Bids
        </Link>
      </Button>
      <Button asChild size="sm" variant={quotes ? "secondary" : "ghost"} className="h-9 sm:h-7">
        <Link href="/workspace/quotes" aria-current={quotes ? "page" : undefined}>
          Quotes
        </Link>
      </Button>
    </nav>
  )
}
