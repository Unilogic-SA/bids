import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import type { AdminSyncRun } from "./monitoring-types"
import { containsPattern, LOOKUP_LIMIT, SYNC_RUNS_SHOWN, type TenderOverride } from "./tenders-rules"

const RUN_COLUMNS = "id,mode,status,date_from,date_to,page_size,fetched_count,open_count,upserted_tender_count,upserted_document_count,started_at,completed_at,message"

export async function loadSyncRuns(service: ServiceClient): Promise<{ runs: AdminSyncRun[]; failed: boolean }> {
  const { data, error } = await service.from("tender_sync_runs").select(RUN_COLUMNS).order("started_at", { ascending: false }).limit(SYNC_RUNS_SHOWN)
  if (error) return { runs: [], failed: true }
  return { runs: (data ?? []) as unknown as AdminSyncRun[], failed: false }
}

export type TenderHit = { ocid: string; tender_no: string; title: string | null; title_snippet: string | null; bid_description: string | null; buyer_name: string | null; closing_at: string | null; derived_status: string; admin_hidden_at: string | null }
const HIT_COLUMNS = "ocid,tender_no,title,title_snippet,bid_description,buyer_name,closing_at,derived_status,admin_hidden_at"

/** Find notices by exact OCID, part of a tender number, or words in its title or description. */
export async function lookupTenders(service: ServiceClient, query: string): Promise<{ hits: TenderHit[]; failed: boolean }> {
  const pattern = containsPattern(query)
  const [byOcid, byNumber, byTitle, byDescription] = await Promise.all([
    service.from("tenders").select(HIT_COLUMNS).eq("ocid", query).limit(1),
    service.from("tenders").select(HIT_COLUMNS).ilike("tender_no", pattern).order("closing_at", { ascending: false, nullsFirst: false }).limit(LOOKUP_LIMIT),
    service.from("tenders").select(HIT_COLUMNS).ilike("title", pattern).order("closing_at", { ascending: false, nullsFirst: false }).limit(LOOKUP_LIMIT),
    service.from("tenders").select(HIT_COLUMNS).ilike("bid_description", pattern).order("closing_at", { ascending: false, nullsFirst: false }).limit(LOOKUP_LIMIT),
  ])
  if (byOcid.error && byNumber.error && byTitle.error && byDescription.error) return { hits: [], failed: true }
  const hits = new Map<string, TenderHit>()
  for (const result of [byOcid, byNumber, byTitle, byDescription]) for (const row of (result.data ?? []) as unknown as TenderHit[]) if (!hits.has(row.ocid)) hits.set(row.ocid, row)
  return { hits: [...hits.values()].slice(0, LOOKUP_LIMIT), failed: false }
}

export type AdminTender = Record<string, unknown> & { ocid: string; tender_no: string; title: string | null }
export type AdminTenderDocument = { document_title: string | null; document_url: string; file_name: string | null; date_published: string | null }

/** Every stored field of one notice except the raw source payloads, plus its documents. */
export async function loadTender(
  service: ServiceClient,
  ocid: string
): Promise<{ tender: AdminTender | null; documents: AdminTenderDocument[]; override: TenderOverride | null; failed: boolean }> {
  const [tender, documents, override] = await Promise.all([
    service.from("tenders").select("*").eq("ocid", ocid).maybeSingle(),
    service.from("tender_documents").select("document_title,document_url,file_name,date_published").eq("tender_ocid", ocid).order("document_index").limit(100),
    service.from("tender_overrides").select("hidden_at,province,industry,reason,source_province,source_industry,updated_at").eq("ocid", ocid).maybeSingle(),
  ])
  if (tender.error) return { tender: null, documents: [], override: null, failed: true }
  if (!tender.data) return { tender: null, documents: [], override: null, failed: false }
  const { raw_release: _release, raw_tender: _raw, search_vector: _vector, ...fields } = tender.data as Record<string, unknown>
  void _release
  void _raw
  void _vector
  return { tender: fields as AdminTender, documents: (documents.data ?? []) as AdminTenderDocument[], override: (override.data ?? null) as TenderOverride | null, failed: false }
}
