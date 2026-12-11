import { z } from "zod"

import { PROVINCES } from "./tenders-rules"

const ocid = z.string().trim().regex(/^[A-Za-z0-9_.:-]{1,250}$/, "That tender reference isn't valid.")
const reason = z.string().trim().max(500, "Keep the reason under 500 characters.").optional().default("")

export const hideTenderInput = z.object({ ocid, reason })
export const unhideTenderInput = z.object({ ocid })
export const correctTenderInput = z.object({
  ocid,
  province: z.union([z.literal(""), z.enum(PROVINCES)]).transform((value) => value || null),
  industry: z
    .string()
    .trim()
    .max(200, "Keep the industry under 200 characters.")
    .transform((value) => value || null),
  reason,
})
