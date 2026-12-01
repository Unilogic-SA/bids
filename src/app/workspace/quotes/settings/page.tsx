import type { Metadata } from "next"
import { QuoteSettingsPage } from "@/components/quotes/quote-settings"
export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Quote settings",
  robots: { index: false, follow: false }
}
export default function QuoteSettingsRoute() {
  return <QuoteSettingsPage />
}
