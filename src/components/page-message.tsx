import Link from "next/link"
import type { ReactNode } from "react"

import { PAGE_CONTAINER, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { authPageHref } from "@/lib/auth/redirects"
import { cn } from "@/lib/utils"

/** A whole page that can only say one thing: its title, a line of text and the next step. */
export function PageMessage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="w-full min-w-0">
      <PageHeader title={title} description={description} />
      <div className={cn(PAGE_CONTAINER, "flex flex-wrap items-center gap-2 pt-3 pb-6")}>{children}</div>
    </main>
  )
}

/** What a page that needs an account shows to someone who is signed out. The page keeps its own title. */
export function SignedOutPage({ title, description, next, children }: { title: string; description: string; next: string; children?: ReactNode }) {
  return (
    <PageMessage title={title} description={description}>
      <Button asChild>
        <Link href={authPageHref("/sign-in", next)}>Sign in</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href={authPageHref("/sign-up", next)}>Create account</Link>
      </Button>
      {children}
    </PageMessage>
  )
}
