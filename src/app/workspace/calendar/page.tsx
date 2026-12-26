import type { Metadata } from "next"
import { PublicFooter } from "@/components/public-footer"
import { Suspense } from "react"
import { CalendarClient } from "@/components/calendar/calendar-client"
import { CalendarSkeleton } from "@/components/calendar/calendar-skeleton"
// Nothing here is worked out per request: the browser reads the dates itself.
export const metadata: Metadata = {
  title: "Calendar",
  robots: { index: false, follow: false },
  alternates: { canonical: "/workspace/calendar" }
}
export default function CalendarPage() {
  return (
    <>
      <Suspense fallback={<CalendarSkeleton />}>
        <CalendarClient />
      </Suspense>
      <PublicFooter />
    </>
  )
}
