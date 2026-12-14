import { z } from "zod"
import { statusIdPattern } from "./statuses"
import { BID_OUTCOMES, BID_STAGES, type WorkspaceFilters } from "./types"
export const ocidSchema = z
  .string()
  .min(1)
  .max(250)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid tender reference")
const dateSchema = z.iso.datetime({ offset: true }).nullable()
export const patchSchema = z
  .object({
    stage: z.enum(BID_STAGES).optional(),
    status: z.string().regex(statusIdPattern).optional(),
    outcome: z.enum(BID_OUTCOMES).nullable().optional(),
    notes: z.string().max(10000).optional(),
    submitted_at: dateSchema.optional(),
    submission_reference: z.string().trim().max(500).nullable().optional(),
    archive: z.boolean().optional(),
    briefing_attended_at: dateSchema.optional(),
    acknowledge_deadline: z.boolean().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "No changes supplied")
  .refine((value) => value.status === undefined || value.stage !== undefined, "Choose a status again")
export const mutationSchema = z
  .object({
    id: z.uuid(),
    version: z.number().int().min(1),
    patch: patchSchema
  })
  .strict()
export const importSchema = z
  .array(ocidSchema)
  .min(1)
  .max(50)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "Duplicate tender references"
  )
export function parseWorkspaceFilters(
  params: URLSearchParams
): WorkspaceFilters {
  const stage = params.get("stage")
  const assignee = params.get("assignee")
  return {
    q: (params.get("q") || "").trim().slice(0, 200),
    state:
      params.get("state") === "completed"
        ? "completed"
        : params.get("state") === "archived"
          ? "archived"
          : "active",
    stage: stage && statusIdPattern.test(stage) ? stage : "all",
    week: params.get("week") === "1",
    assignee: assignee && z.uuid().safeParse(assignee).success ? assignee : null,
    page: boundedInt(params.get("page"), 1, 2000)
  }
}
function boundedInt(value: string | null, fallback: number, max: number) {
  const n = Number(value)
  return value && Number.isInteger(n) && n >= fallback
    ? Math.min(n, max)
    : fallback
}
