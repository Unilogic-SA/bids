"use client"

import Form from "next/form"
import { ListingSubmitButton } from "@/components/listing-submit-button"

import { useRef, useState } from "react"
import Link from "next/link"
import { IconAdjustmentsHorizontal, IconChevronDown, IconRotate } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupInput,
} from "@/components/ui/input-group"
import { TenderSearchInput } from "@/components/tender-search-input"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Separator } from "@/components/ui/separator"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import {
  DEFAULT_LISTING_SORT,
  INDUSTRY_FILTERS,
  REGION_OPTIONS,
  SORT_OPTIONS,
  TENDER_TYPE_FILTERS,
} from "@/lib/tenders/filters"
import type { ListingSearchParams } from "@/lib/tenders/types"
import { buildListingHref, getDefaultListingSort } from "@/lib/tenders/navigation"
import { trackUmamiEvent } from "@/lib/analytics"

type ListingFilterIslandProps = {
  filters: ListingSearchParams
  /** Where Reset goes: Discover, or the hub the filters belong to. */
  resetHref?: string
}

export function ListingFilterIsland({ filters, resetHref = "/" }: ListingFilterIslandProps) {
  return (
    // Desktop only: the filter column is grouped in its own card. Phones use
    // MobileListingControls (bottom sheets) instead.
    <Card size="sm">
      <Form
        action="/"
        className="flex flex-col gap-(--card-spacing)"
        onSubmit={(event) => trackFilterApply("desktop", event.currentTarget)}
      >
        <CardContent>
          <SearchFilterFields filters={filters} idPrefix="desktop" includeSort />
        </CardContent>

        <CardFooter className="justify-between gap-2 border-t">
          <Button asChild size="sm" variant="outline">
            <Link
              href={resetHref}
              onClick={() =>
                trackUmamiEvent("tender_filter_reset", { surface: "desktop" })
              }
            >
              <IconRotate data-icon="inline-start" />
              Reset
            </Link>
          </Button>
          <ListingSubmitButton size="sm" />
        </CardFooter>
      </Form>
    </Card>
  )
}

/**
 * Phone controls. On Discover the header search is hidden, so `search` puts a
 * search field above Filters and Sort, and the Filters sheet drops its own.
 */
export function MobileListingControls({ filters, resetHref = "/", search = false }: ListingFilterIslandProps & { search?: boolean }) {
  const searchTitleRef = useRef<HTMLHeadingElement>(null)
  const sortTitleRef = useRef<HTMLHeadingElement>(null)
  // Applying slides the drawer away while the new results load.
  const [open, setOpen] = useState<"search" | "sort" | null>(null)
  const openChange = (panel: "search" | "sort") => (next: boolean) =>
    setOpen((current) => (next ? panel : current === panel ? null : current))
  const activeFilterCount = countActiveFilters({
    buyer: filters.buyer,
    industry: filters.industry,
    q: search ? undefined : filters.q,
    region: filters.region,
    tenderType: filters.tenderType,
  })
  const selectedSort =
    SORT_OPTIONS.find((option) => option.value === filters.sort) ||
    SORT_OPTIONS.find((option) => option.value === DEFAULT_LISTING_SORT)

  const controls = (
    <div className="grid grid-cols-[1fr_auto_1fr] overflow-hidden rounded-md border bg-card">
      <Drawer open={open === "search"} onOpenChange={openChange("search")}>
        <DrawerTrigger asChild>
          <Button
            className="justify-center rounded-none font-normal text-muted-foreground"
            size="sm"
            onClick={() =>
              trackUmamiEvent("tender_filter_panel_open", { panel: "search" })
            }
            variant="ghost"
          >
            <IconAdjustmentsHorizontal data-icon="inline-start" />
            Filters
            {activeFilterCount > 0 ? (
              <Badge
                aria-label={`${activeFilterCount} active ${activeFilterCount === 1 ? "filter" : "filters"}`}
                className="min-w-5 px-1.5"
              >
                {activeFilterCount}
              </Badge>
            ) : null}
            <IconChevronDown data-icon="inline-end" />
          </Button>
        </DrawerTrigger>
        <DrawerContent
          className="overflow-hidden data-[vaul-drawer-direction=bottom]:max-h-[85dvh]"
          onOpenAutoFocus={(event) => {
            // Keep mobile keyboards and native pickers closed until requested.
            event.preventDefault()
            searchTitleRef.current?.focus({ preventScroll: true })
          }}
        >
          <DrawerHeader className="shrink-0">
            <DrawerTitle ref={searchTitleRef} tabIndex={-1}>
              Search and filters
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose search terms and filters, then apply them.
            </DrawerDescription>
          </DrawerHeader>
          <Form
            className="flex min-h-0 flex-col"
            action="/"
            onSubmit={(event) => {
              trackFilterApply("mobile_search", event.currentTarget)
              setOpen(null)
            }}
          >
            <HiddenInput
              name="sort"
              value={
                filters.sortExplicit ? filters.sort : undefined
              }
            />
            {search ? <HiddenInput name="q" value={filters.q} /> : null}
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4">
              <SearchFilterFields filters={filters} idPrefix="mobile-filter" includeSearch={!search} />
            </div>
            <DrawerFooter className="shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button asChild variant="outline">
                <Link
                  href={resetHref}
                  onClick={() =>
                    trackUmamiEvent("tender_filter_reset", {
                      surface: "mobile_search",
                    })
                  }
                >
                  <IconRotate data-icon="inline-start" />
                  Reset
                </Link>
              </Button>
              <ListingSubmitButton />
            </DrawerFooter>
          </Form>
        </DrawerContent>
      </Drawer>

      <Separator orientation="vertical" />

      <Drawer open={open === "sort"} onOpenChange={openChange("sort")}>
        <DrawerTrigger asChild>
          <Button
            className="justify-center rounded-none font-normal text-muted-foreground"
            size="sm"
            onClick={() =>
              trackUmamiEvent("tender_filter_panel_open", { panel: "sort" })
            }
            variant="ghost"
          >
            {selectedSort?.label || "Sort By"}
            <IconChevronDown data-icon="inline-end" />
          </Button>
        </DrawerTrigger>
        <DrawerContent
          className="overflow-hidden data-[vaul-drawer-direction=bottom]:max-h-[85dvh]"
          onOpenAutoFocus={(event) => {
            // Keep mobile keyboards and native pickers closed until requested.
            event.preventDefault()
            sortTitleRef.current?.focus({ preventScroll: true })
          }}
        >
          <DrawerHeader className="shrink-0">
            <DrawerTitle ref={sortTitleRef} tabIndex={-1}>
              Sort By
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose how tenders are ordered, then apply your selection.
            </DrawerDescription>
          </DrawerHeader>
          <Form
            className="flex min-h-0 flex-col"
            action="/"
            onSubmit={(event) => {
              trackFilterApply("mobile_sort", event.currentTarget)
              setOpen(null)
            }}
          >
            <PreservedFilterInputs filters={filters} />
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4">
              <FieldSet>
                <FieldLegend className="sr-only">Sort tenders</FieldLegend>
                <FieldGroup>
                  <SortField filters={filters} id="mobile-sort-sort" />
                </FieldGroup>
              </FieldSet>
            </div>
            <DrawerFooter className="shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button asChild variant="outline">
                <Link
                  href={buildListingHref(filters, {
                    sortExplicit: false,
                    page: 1,
                  })}
                  onClick={() =>
                    trackUmamiEvent("tender_filter_reset", {
                      surface: "mobile_sort",
                    })
                  }
                >
                  <IconRotate data-icon="inline-start" />
                  Reset
                </Link>
              </Button>
              <ListingSubmitButton />
            </DrawerFooter>
          </Form>
        </DrawerContent>
      </Drawer>
    </div>
  )
  if (!search) return controls
  return (
    <div className="grid gap-2">
      <Form
        action="/"
        role="search"
        onSubmit={(event) => trackFilterApply("mobile_inline_search", event.currentTarget)}
      >
        <PreservedFilterInputs filters={filters} omitQuery />
        <HiddenInput name="sort" value={filters.sortExplicit ? filters.sort : undefined} />
        <TenderSearchInput id="mobile-inline-q" label="Search tenders" defaultValue={filters.q} />
      </Form>
      {controls}
    </div>
  )
}

function SearchFilterFields({
  filters,
  includeSort,
  includeSearch = true,
  idPrefix,
}: ListingFilterIslandProps & {
  includeSort?: boolean
  includeSearch?: boolean
  idPrefix: string
}) {
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Tender filters</FieldLegend>
      <FieldGroup className="gap-3">
        {includeSearch ? (
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-q`}>Search</FieldLabel>
            <TenderSearchInput id={`${idPrefix}-q`} defaultValue={filters.q} />
          </Field>
        ) : null}

        <Field>
          <FieldLabel htmlFor={`${idPrefix}-region`}>Region</FieldLabel>
          <NativeSelect
            className="w-full"
            defaultValue={filters.region || ""}
            id={`${idPrefix}-region`}
            name="region"
          >
            <NativeSelectOption value="">All regions</NativeSelectOption>
            {REGION_OPTIONS.map((region) => (
              <NativeSelectOption key={region.value} value={region.value}>
                {region.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${idPrefix}-buyer`}>Buyer</FieldLabel>
          <InputGroup>
            <InputGroupInput
              defaultValue={filters.buyer || ""}
              id={`${idPrefix}-buyer`}
              name="buyer"
              placeholder="Buyer contains…"
            />
          </InputGroup>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${idPrefix}-industry`}>Industry</FieldLabel>
          <NativeSelect
            className="w-full"
            defaultValue={filters.industry || ""}
            id={`${idPrefix}-industry`}
            name="industry"
          >
            <NativeSelectOption value="">All industries</NativeSelectOption>
            {INDUSTRY_FILTERS.map((industry) => (
              <NativeSelectOption key={industry.value} value={industry.value}>
                {industry.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${idPrefix}-type`}>Type</FieldLabel>
          <NativeSelect
            className="w-full"
            defaultValue={filters.tenderType || ""}
            id={`${idPrefix}-type`}
            name="type"
          >
            <NativeSelectOption value="">All types</NativeSelectOption>
            {TENDER_TYPE_FILTERS.map((tenderType) => (
              <NativeSelectOption
                key={tenderType.value}
                value={tenderType.value}
              >
                {tenderType.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        {includeSort ? (
          <SortField filters={filters} id={`${idPrefix}-sort`} />
        ) : null}
      </FieldGroup>
    </FieldSet>
  )
}

function SortField({
  filters,
  id,
}: ListingFilterIslandProps & {
  id: string
}) {
  // The empty value keeps canonical URLs; it is labelled with the order it
  // produces, which is also hidden from the explicit list to avoid duplicates.
  const defaultSort = filters.q ? "relevance" : DEFAULT_LISTING_SORT
  const defaultLabel = SORT_OPTIONS.find((option) => option.value === defaultSort)?.label
  const selected = filters.sortExplicit && filters.sort !== defaultSort ? filters.sort : ""
  return (
    <Field>
      <FieldLabel htmlFor={id}>Sort</FieldLabel>
      <NativeSelect
        className="w-full"
        defaultValue={selected}
        id={id}
        key={selected || "default"}
        name="sort"
      >
        <NativeSelectOption value="">{defaultLabel}</NativeSelectOption>
        {SORT_OPTIONS.filter((sort) => sort.value !== defaultSort).map((sort) => (
          <NativeSelectOption key={sort.value} value={sort.value}>
            {sort.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  )
}

function PreservedFilterInputs({ filters, omitQuery = false }: ListingFilterIslandProps & { omitQuery?: boolean }) {
  return (
    <>
      {omitQuery ? null : <HiddenInput name="q" value={filters.q} />}
      <HiddenInput name="region" value={filters.region} />
      <HiddenInput name="buyer" value={filters.buyer} />
      <HiddenInput name="industry" value={filters.industry} />
      <HiddenInput name="type" value={filters.tenderType} />
    </>
  )
}

function HiddenInput({
  name,
  value,
}: {
  name: string
  value?: string | null
}) {
  return value ? <input name={name} type="hidden" value={value} /> : null
}

function trackFilterApply(surface: string, form: HTMLFormElement) {
  const formData = new FormData(form)
  const query = String(formData.get("q") || "").trim()
  const buyer = String(formData.get("buyer") || "").trim()
  const region = String(formData.get("region") || "")
  const industry = String(formData.get("industry") || "")
  const tenderType = String(formData.get("type") || "")
  const sort = String(formData.get("sort") || getDefaultListingSort(query))

  trackUmamiEvent("tender_filter_apply", {
    active_filters: countActiveFilters({
      buyer,
      industry,
      q: query,
      region,
      tenderType,
    }),
    buyer_present: Boolean(buyer),
    industry: industry || "all",
    query_length: query.length,
    query_present: Boolean(query),
    region: region || "all",
    sort,
    surface,
    tender_type: tenderType || "all",
  })
}

function countActiveFilters(filters: {
  buyer?: string
  industry?: string
  q?: string
  region?: string
  tenderType?: string
}) {
  return Object.values(filters).filter(Boolean).length
}
