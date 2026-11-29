"use client"

import Form from "next/form"
import { useFormStatus } from "react-dom"
import { IconSearch } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { trackUmamiEvent } from "@/lib/analytics"
import type { ListingSearchParams } from "@/lib/tenders/types"

// The Discover hero search. Active filters ride along, so a new search keeps the
// chosen province, category, type and sort; the page resets to 1.
export function DiscoverSearch({ filters }: { filters: ListingSearchParams }) {
  return (
    <Form
      action="/"
      role="search"
      className="flex w-full max-w-2xl gap-2"
      onSubmit={(event) => {
        const query = String(new FormData(event.currentTarget).get("q") || "").trim()
        trackUmamiEvent("tender_filter_apply", {
          surface: "hero_search",
          query_present: Boolean(query),
          query_length: query.length,
        })
      }}
    >
      <label htmlFor="discover-q" className="sr-only">
        Search tenders
      </label>
      <div className="relative min-w-0 flex-1">
        <IconSearch
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
        />
        <input
          id="discover-q"
          name="q"
          type="search"
          defaultValue={filters.q || ""}
          placeholder="Search by keyword, buyer or tender number"
          maxLength={100}
          autoComplete="off"
          className="h-11 w-full rounded-lg border border-input bg-background pr-3 pl-10 text-[0.9375rem] shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
        />
      </div>
      {filters.region ? <input type="hidden" name="region" value={filters.region} /> : null}
      {filters.buyer ? <input type="hidden" name="buyer" value={filters.buyer} /> : null}
      {filters.industry ? <input type="hidden" name="industry" value={filters.industry} /> : null}
      {filters.tenderType ? <input type="hidden" name="type" value={filters.tenderType} /> : null}
      {filters.sortExplicit && filters.sort !== "relevance" ? (
        <input type="hidden" name="sort" value={filters.sort} />
      ) : null}
      <SearchButton />
    </Form>
  )
}

function SearchButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" className="h-11 px-5 text-[0.9375rem]" disabled={pending}>
      {pending ? <Spinner aria-label="Searching tenders" /> : null}
      Search
    </Button>
  )
}
