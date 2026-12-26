import type { Metadata } from "next"
import { ProofPage } from "./proof"

export const metadata: Metadata = { title: "Fill in: test page", robots: { index: false, follow: false } }

/** A throwaway page to try EmbedPDF on real tender forms, before anything else is built on it. */
export default function Page() {
  return <ProofPage />
}
