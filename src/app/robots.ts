import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Account and admin pages have nothing to index; crawlers following
        // sign-in/sign-up links (with ?next=) were a source of CPU-limit failures.
        disallow: process.env.VERCEL_ENV === "preview"
          ? ["/"]
          : ["/api/", "/auth/", "/join/", "/sign-in", "/sign-up", "/forgot-password", "/account/", "/workspace", "/admin", "/invitations/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  }
}
