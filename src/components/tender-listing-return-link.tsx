"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, type ComponentProps, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { parseListingReturnHref } from "@/lib/tenders/navigation"

export function TenderListingReturnButton() {
  const searchParams = useSearchParams()
  const listingHref = parseListingReturnHref(searchParams.getAll("from"))

  return (
    <Button asChild size="sm">
      <Link href={listingHref}>Discover tenders</Link>
    </Button>
  )
}

/**
 * Link back to the Discover listing the visitor came from (`?from=`).
 *
 * The return target is read in the browser so that tender pages can be
 * statically cached: the server render must not depend on search params.
 * Until the client resolves the param, the link points to Discover.
 */
type BackLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { children: ReactNode }

// Props are forwarded so the link works inside `<Button asChild size="sm">`.
export function TenderListingBackLink(props: BackLinkProps) {
  return (
    <Suspense fallback={<Link {...props} href="/" />}>
      <ResolvedListingBackLink {...props} />
    </Suspense>
  )
}

function ResolvedListingBackLink(props: BackLinkProps) {
  const searchParams = useSearchParams()

  return <Link {...props} href={parseListingReturnHref(searchParams.getAll("from"))} />
}
