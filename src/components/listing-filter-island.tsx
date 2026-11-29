"use client"

import Form from "next/form"
import { ListingSubmitButton } from "@/components/listing-submit-button"

import { useRef } from "react"
import Link from "next/link"
import { IconAdjustmentsHorizontal, IconChevronDown, IconRotate } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { Spinner } from "@/components/ui/spinner"
import { useFormStatus } from "react-dom"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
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
}

// Desktop filters apply as they change: a select submits on change, the buyer
// field on Enter or when it loses focus with a new value. Search lives in the
// Discover header, so the current query rides along as a hidden field.
export function ListingFilterIsland({ filters }: ListingFilterIslandProps) {
  const activeFilterCount = countActiveFilters({
    buyer: filters.buyer,
    industry: filters.industry,
    region: filters.region,
    tenderType: filters.tenderType,
  })
  return (
    <div className="rounded-lg border bg-canvas p-4">
      <Form
        action="/"
        onChange={(event) => {
          const target = event.target as HTMLElement
          if (target instanceof HTMLSelectElement) event.currentTarget.requestSubmit()
        }}
        onBlur={(event) => {
          const target = event.target
          if (target instanceof HTMLInputElement && target.name === "buyer" && target.value.trim() !== (filters.buyer || ""))
            event.currentTarget.requestSubmit()
        }}
        onSubmit={(event) => {
          trackFilterApply("desktop", event.currentTarget)
          omitEmptyFields(event.currentTarget)
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Filters</p>
          <FilterPendingState />
          {activeFilterCount > 0 ? (
            <Link
              className="text-xs font-medium text-link underline-offset-4 hover:underline"
              href={buildListingHref({ q: filters.q, sort: filters.sort, sortExplicit: filters.sortExplicit, page: 1 })}
              onClick={() => trackUmamiEvent("tender_filter_reset", { surface: "desktop" })}
            >
              Clear filters
            </Link>
          ) : null}
        </div>
        <HiddenInput name="q" value={filters.q} />
        <SearchFilterFields filters={filters} idPrefix="desktop" includeSort />
        <button type="submit" className="sr-only">
          Apply filters
        </button>
      </Form>
    </div>
  )
}

function FilterPendingState() {
  const { pending } = useFormStatus()
  return pending ? (
    <span role="status" className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Spinner className="size-3" />
      Updating
    </span>
  ) : null
}

export function MobileListingControls({ filters }: ListingFilterIslandProps) {
  const searchTitleRef = useRef<HTMLHeadingElement>(null)
  const sortTitleRef = useRef<HTMLHeadingElement>(null)
  const activeFilterCount = countActiveFilters({
    buyer: filters.buyer,
    industry: filters.industry,
    region: filters.region,
    tenderType: filters.tenderType,
  })
  const selectedSort =
    SORT_OPTIONS.find((option) => option.value === filters.sort) ||
    SORT_OPTIONS.find((option) => option.value === DEFAULT_LISTING_SORT)

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] overflow-hidden rounded-md border bg-card">
      <Sheet>
        <SheetTrigger asChild>
          <Button
            className="h-8 justify-center rounded-none font-normal text-muted-foreground"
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
        </SheetTrigger>
        <SheetContent
          className="max-h-[85dvh] gap-0 overflow-hidden rounded-t-xl p-0"
          side="bottom"
          onOpenAutoFocus={(event) => {
            // Keep mobile keyboards and native pickers closed until requested.
            event.preventDefault()
            searchTitleRef.current?.focus({ preventScroll: true })
          }}
        >
          <SheetHeader className="shrink-0">
            <SheetTitle ref={searchTitleRef} tabIndex={-1}>
              Filters
            </SheetTitle>
            <SheetDescription className="sr-only">
              Choose filters, then apply them.
            </SheetDescription>
          </SheetHeader>
          <Form
            className="flex min-h-0 flex-col"
            action="/"
                onSubmit={(event) => {
              trackFilterApply("mobile_search", event.currentTarget)
              omitEmptyFields(event.currentTarget)
            }}
          >
            <HiddenInput name="q" value={filters.q} />
            <HiddenInput
              name="sort"
              value={
                filters.sortExplicit ? filters.sort : undefined
              }
            />
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4">
              <SearchFilterFields filters={filters} idPrefix="mobile-filter" />
            </div>
            <SheetFooter className="shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button asChild variant="outline">
                <Link
                  href="/"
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
            </SheetFooter>
          </Form>
        </SheetContent>
      </Sheet>

      <Separator orientation="vertical" />

      <Sheet>
        <SheetTrigger asChild>
          <Button
            className="h-8 justify-center rounded-none font-normal text-muted-foreground"
            size="sm"
            onClick={() =>
              trackUmamiEvent("tender_filter_panel_open", { panel: "sort" })
            }
            variant="ghost"
          >
            {selectedSort?.label || "Sort By"}
            <IconChevronDown data-icon="inline-end" />
          </Button>
        </SheetTrigger>
        <SheetContent
          className="max-h-[85dvh] gap-0 overflow-hidden rounded-t-xl p-0"
          side="bottom"
          onOpenAutoFocus={(event) => {
            // Keep mobile keyboards and native pickers closed until requested.
            event.preventDefault()
            sortTitleRef.current?.focus({ preventScroll: true })
          }}
        >
          <SheetHeader className="shrink-0">
            <SheetTitle ref={sortTitleRef} tabIndex={-1}>
              Sort By
            </SheetTitle>
            <SheetDescription className="sr-only">
              Choose how tenders are ordered, then apply your selection.
            </SheetDescription>
          </SheetHeader>
          <Form
            className="flex min-h-0 flex-col"
            action="/"
                onSubmit={(event) => {
              trackFilterApply("mobile_sort", event.currentTarget)
              omitEmptyFields(event.currentTarget)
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
            <SheetFooter className="shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
            </SheetFooter>
          </Form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function SearchFilterFields({
  filters,
  includeSort,
  idPrefix,
}: ListingFilterIslandProps & {
  includeSort?: boolean
  idPrefix: string
}) {
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Tender filters</FieldLegend>
      <FieldGroup className="gap-3 [&_label]:text-[0.8125rem] [&_select]:h-8 [&_select]:bg-background [&_select]:text-[0.8125rem] [&_input]:h-8 [&_input]:text-[0.8125rem] [&_[data-slot=input-group]]:h-8 [&_[data-slot=input-group]]:bg-background">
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

function PreservedFilterInputs({ filters }: ListingFilterIslandProps) {
  return (
    <>
      <HiddenInput name="q" value={filters.q} />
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

// Keeps applied-filter URLs clean (no "buyer=&industry="): empty fields are
// left out of this submission, then re-enabled once it has been read.
function omitEmptyFields(form: HTMLFormElement) {
  const empty = Array.from(form.elements).filter(
    (element): element is HTMLInputElement | HTMLSelectElement =>
      (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) &&
      Boolean(element.name) &&
      !element.disabled &&
      element.value === ""
  )
  for (const element of empty) element.disabled = true
  window.setTimeout(() => {
    for (const element of empty) element.disabled = false
  })
}
