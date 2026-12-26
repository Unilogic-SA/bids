import type { Metadata } from "next"

import { TenderNotFoundScreen } from "@/components/not-found-screens"

export const metadata: Metadata = { title: "Tender not found" }

export default function TenderNotFoundPage() {
  return <TenderNotFoundScreen />
}
