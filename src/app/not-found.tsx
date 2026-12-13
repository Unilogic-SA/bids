import type { Metadata } from "next"

import { NotFoundScreen } from "@/components/not-found-screens"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <NotFoundScreen
      title="Page not found"
      description="The page you are looking for does not exist or has moved. Search for a tender or go to one of the pages below."
    />
  )
}
