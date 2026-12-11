import { z } from "zod"

import { COPY_KEYS, type CopyKey } from "./copy-keys"

/** content/site-copy.json: only defined keys, each plain text within its limit. */
export const siteCopySchema = z
  .strictObject(
    Object.fromEntries(
      (Object.keys(COPY_KEYS) as CopyKey[]).map((key) => [
        key,
        z
          .string()
          .min(1)
          .max(COPY_KEYS[key].max, `${key} is over ${COPY_KEYS[key].max} characters`)
          .refine((value) => !/[<>]/.test(value), `${key} has < or >`)
          .optional(),
      ])
    ) as Record<CopyKey, z.ZodOptional<z.ZodString>>
  )

export const SITE_COPY_PATH = "content/site-copy.json"
