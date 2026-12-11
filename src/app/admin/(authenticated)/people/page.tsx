import type { Metadata } from "next"
import Link from "next/link"

import { SiteHeader } from "@/components/site-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { requireAdminSession } from "@/lib/admin/auth"
import { listPeople } from "@/lib/admin/people"
import { isSuspended, parsePage, parsePeopleQuery, PEOPLE_PAGE_SIZE } from "@/lib/admin/people-rules"
import { createServiceRoleClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "People", robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }

const dateFormat = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : "Never")

export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  await requireAdminSession("/admin/people")
  const params = await searchParams
  const query = parsePeopleQuery(params.q)
  const page = parsePage(params.page)
  const { people, total, failed } = await listPeople(createServiceRoleClient(), query, page)
  const pages = Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE))
  const pageHref = (n: number) => `/admin/people?${new URLSearchParams({ ...(query ? { q: query } : {}), page: String(n) })}`

  return (
    <>
      <SiteHeader title="People" />
      <div className="flex flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">People</h2>
          <p className="text-sm text-muted-foreground">Every OpenBid account, newest first. Search by part of an email address or a name.</p>
        </div>
        <form method="get" role="search" className="flex max-w-xl flex-wrap items-center gap-2">
          <Input name="q" type="search" defaultValue={query} placeholder="Email or name" aria-label="Email or name" className="min-w-0 flex-1" />
          <Button type="submit">Search</Button>
          {query ? (
            <Button asChild variant="ghost">
              <Link href="/admin/people">Clear</Link>
            </Button>
          ) : null}
        </form>
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>Accounts couldn&apos;t be loaded. Refresh the page.</AlertDescription>
          </Alert>
        ) : people.length === 0 ? (
          <p className="text-sm text-muted-foreground">{query ? "No account matches that search." : "No accounts yet."}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {total === 1 ? "1 account" : `${total.toLocaleString("en-ZA")} accounts`}
              {pages > 1 ? `, page ${page} of ${pages}` : ""}
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Last sign-in</TableHead>
                    <TableHead>Workspaces</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {people.map((person) => (
                    <TableRow key={person.user_id}>
                      <TableCell>
                        <Link href={`/admin/people/${person.user_id}`} className="flex flex-col underline-offset-4 hover:underline">
                          <span className="font-medium">{person.display_name ?? person.email ?? "No email"}</span>
                          {person.display_name ? <span className="text-xs text-muted-foreground">{person.email}</span> : null}
                        </Link>
                        {isSuspended(person.banned_until) ? (
                          <Badge variant="destructive" className="mt-1">
                            Suspended
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(person.created_at)}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(person.last_sign_in_at)}</TableCell>
                      <TableCell className="tabular-nums">{person.workspace_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {pages > 1 ? (
              <nav aria-label="Pages" className="flex gap-2">
                {page > 1 ? (
                  <Button asChild variant="outline">
                    <Link href={pageHref(page - 1)}>Previous</Link>
                  </Button>
                ) : null}
                {page < pages ? (
                  <Button asChild>
                    <Link href={pageHref(page + 1)}>Next</Link>
                  </Button>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </div>
    </>
  )
}
