import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconExternalLink } from "@tabler/icons-react";

import {
  ADMIN_CARD,
  ADMIN_LIST,
  AdminFacts,
  AdminPage,
  AdminProblem,
  AdminSection,
} from "@/components/admin/parts";
import { TenderCorrections } from "@/components/admin/tender-corrections";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireAdminSession } from "@/lib/admin/auth";
import { loadTender } from "@/lib/admin/tenders";
import {
  industryOptions,
  parseOcid,
  tenderName,
} from "@/lib/admin/tenders-rules";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { INDUSTRY_FILTERS } from "@/lib/tenders/filters";
import { buildTenderPath, statusLabel } from "@/lib/tenders/format";
import { cn } from "@/lib/utils";

import { NOINDEX } from "../../content/guides/shared";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender", robots: NOINDEX };

const SOURCES = [
  { field: "detail_url", label: "eTenders notice" },
  { field: "original_source_url", label: "Original source" },
  { field: "source_listing_url", label: "Source listing" },
] as const;

const timeFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
});
const formatTime = (value: unknown) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? timeFormat.format(new Date(value))
    : "Not given";
const KNOWN_INDUSTRIES = INDUSTRY_FILTERS.flatMap((filter) => filter.rawValues);
const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : "Not given";

function show(value: unknown) {
  if (value === null || value === undefined || value === "") return "Empty";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function safeHref(value: unknown) {
  return typeof value === "string" && /^https?:\/\//.test(value) ? value : null;
}

export default async function AdminTenderPage({
  params,
}: {
  params: Promise<{ ocid: string }>;
}) {
  const ocid = parseOcid((await params).ocid);
  if (!ocid) notFound();
  await requireAdminSession(`/admin/tenders/${encodeURIComponent(ocid)}`);
  const { tender, documents, override, failed } = await loadTender(
    createServiceRoleClient(),
    ocid,
  );
  if (!failed && !tender) notFound();
  const trail = (name: string) => [
    { name: "Tenders", path: "/admin/tenders" },
    { name, path: `/admin/tenders/${encodeURIComponent(ocid)}` },
  ];

  if (failed || !tender)
    return (
      <AdminPage title="Tender" trail={trail("Tender")}>
        <AdminProblem>
          This tender couldn&apos;t be loaded. Refresh the page.
        </AdminProblem>
      </AdminPage>
    );

  return (
    <AdminPage
      title={<span className="line-clamp-4">{tenderName(tender)}</span>}
      trail={trail(tender.tender_no || "Tender")}
      actions={
        <Button asChild variant="outline">
          <Link
            href={buildTenderPath(tender.ocid)}
            target="_blank"
            rel="noopener"
          >
            Open on the site
            <IconExternalLink data-icon="inline-end" />
          </Link>
        </Button>
      }
    >
      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection title="Summary">
            <div className={cn(ADMIN_CARD, "p-4")}>
              <AdminFacts
                facts={[
                  { label: "Number", value: text(tender.tender_no) },
                  { label: "Buyer", value: text(tender.buyer_name) },
                  { label: "Province", value: text(tender.province) },
                  {
                    label: "Status",
                    value:
                      typeof tender.derived_status === "string"
                        ? statusLabel(tender.derived_status)
                        : "Not given",
                  },
                  { label: "Closes", value: formatTime(tender.closing_at) },
                  { label: "Added", value: formatTime(tender.created_at) },
                ]}
              />
            </div>
          </AdminSection>
          {override?.hidden_at ? (
            <Alert>
              <AlertDescription>
                Hidden from public pages since {formatTime(override.hidden_at)}
                {override.reason ? `. Reason: ${override.reason}` : ""}.
              </AlertDescription>
            </Alert>
          ) : null}
          <AdminSection title="Corrections">
            <TenderCorrections
              ocid={tender.ocid}
              hidden={Boolean(override?.hidden_at)}
              province={override?.province ?? null}
              industry={override?.industry ?? null}
              sourceProvince={
                override
                  ? override.source_province
                  : ((tender.province as string | null) ?? null)
              }
              sourceIndustry={
                override
                  ? override.source_industry
                  : ((tender.industry as string | null) ?? null)
              }
              industries={industryOptions(
                KNOWN_INDUSTRIES,
                (override?.source_industry ?? tender.industry) as string | null,
              )}
            />
          </AdminSection>
          <div className={cn(ADMIN_CARD, "px-4")}>
            <Accordion type="single" collapsible>
              <AccordionItem value="fields">
                <AccordionTrigger className="py-3 text-sm">
                  Everything we store about it
                </AccordionTrigger>
                <AccordionContent>
                  <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[minmax(10rem,auto)_minmax(0,1fr)] sm:gap-y-2">
                    {Object.entries(tender)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([key, value]) => {
                        const shown = show(value);
                        return (
                          <div key={key} className="contents">
                            <dt className="font-mono text-xs text-muted-foreground max-sm:mt-2 sm:pt-0.5">
                              {key}
                            </dt>
                            <dd
                              className={cn(
                                "wrap-anywhere",
                                shown === "Empty" && "text-muted-foreground",
                              )}
                            >
                              {shown}
                            </dd>
                          </div>
                        );
                      })}
                  </dl>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <AdminSection title="Where it came from">
            <ul className={ADMIN_LIST}>
              {SOURCES.flatMap(({ field, label }) => {
                const href = safeHref(tender[field]);
                return href
                  ? [<OutLink key={field} href={href} label={label} />]
                  : [];
              })}
              {SOURCES.every(({ field }) => !safeHref(tender[field])) ? (
                <li className="px-4 py-3 text-sm text-muted-foreground">
                  No source links stored.
                </li>
              ) : null}
            </ul>
          </AdminSection>
          <AdminSection title="Documents">
            {documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No documents stored.
              </p>
            ) : (
              <ul className={ADMIN_LIST}>
                {documents.map((document) => {
                  const href = safeHref(document.document_url);
                  const label =
                    document.document_title || document.file_name || "Document";
                  return href ? (
                    <OutLink
                      key={document.document_url}
                      href={href}
                      label={label}
                    />
                  ) : (
                    <li
                      key={document.document_url}
                      className="px-4 py-3 text-sm wrap-anywhere"
                    >
                      {label}
                    </li>
                  );
                })}
              </ul>
            )}
          </AdminSection>
        </div>
      </div>
    </AdminPage>
  );
}

function OutLink({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <span className="min-w-0 wrap-anywhere">{label}</span>
        <IconExternalLink
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      </a>
    </li>
  );
}
