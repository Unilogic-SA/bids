"use server"

import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"

import { publishDrafts, refreshPublish, type PublishOutcome, type PublishRow } from "./publish"

/** Turns every saved draft into one commit and pull request on the repository. */
export const publishContent = adminAction<z.ZodObject<Record<string, never>>, PublishOutcome>("content.publish", z.object({}), async (_input, { service, session }) =>
  publishDrafts(service, session)
)

/** Checks GitHub for one publish; the Publish page calls it every 15 seconds while one is on its way. */
export const refreshContentPublish = adminAction<z.ZodObject<{ publishId: z.ZodUUID }>, PublishRow | null>(
  "content.publish_status",
  z.object({ publishId: z.uuid() }),
  async ({ publishId }, { service }) => refreshPublish(service, publishId)
)
