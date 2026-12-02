"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAccount } from "@/components/account/account-provider"

/** Bids / Quotes switch for workspaces that have quotes turned on. */
export function WorkspaceSections() {
  const { account } = useAccount()
  const pathname = usePathname()
  if (account.status !== "signed-in" || !account.workspace.quotesEnabled) return null
  const quotes = pathname.startsWith("/workspace/quotes")
  // Looks like the shadcn tabs list, but these are pages, so they stay links.
  const item = (active: boolean) =>
    cn(
      "h-9 rounded-md px-3 sm:h-[26px]",
      active ? "bg-background text-foreground shadow-sm hover:bg-background dark:bg-input/30" : "text-muted-foreground hover:bg-transparent hover:text-foreground"
    )
  return (
    <nav aria-label="Workspace sections" className="inline-flex items-center rounded-lg bg-muted p-[3px]">
      <Button asChild size="sm" variant="ghost" className={item(!quotes)}>
        <Link href="/workspace" aria-current={quotes ? undefined : "page"}>
          Bids
        </Link>
      </Button>
      <Button asChild size="sm" variant="ghost" className={item(quotes)}>
        <Link href="/workspace/quotes" aria-current={quotes ? "page" : undefined}>
          Quotes
        </Link>
      </Button>
    </nav>
  )
}
