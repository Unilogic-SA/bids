import type { Metadata } from "next"
import { PublicFooter } from "@/components/public-footer"

import { ServicesHome } from "@/components/service-space/services-home"

export const metadata: Metadata = {
  title: "Services",
  robots: { index: false, follow: false },
}

export default function ServicesHomePage() {
  return (
    <>
      <ServicesHome />
      <PublicFooter />
    </>
  )
}
