import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { HTML_LIMITED_BOTS } from "./src/lib/html-limited-bots";
import { RETIRED_SERVICES, retiredServicePath } from "./src/lib/services/catalogue";

// Baseline security headers for every page and API route. Referrer-Policy is
// left to the browser default (strict-origin-when-cross-origin) so the stricter
// no-referrer set by src/proxy.ts on invitation pages is never overridden.
// HSTS omits includeSubDomains: the zone also holds mail-only subdomains.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
]

const nextConfig: NextConfig = {
  // Crawlers that must see metadata in <head>: Next's default list plus plain
  // Googlebot and the AI search agents. See src/lib/html-limited-bots.ts.
  htmlLimitedBots: HTML_LIMITED_BOTS,
  // Load only the Radix components a page uses, not the whole package.
  experimental: { optimizePackageImports: ["radix-ui"] },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }]
  },
  // The canonical origin is https://www.openbid.co.za (see docs/seo.md).
  // Vercel used to redirect the apex domain; on Cloudflare the app does it.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "openbid.co.za" }],
        destination: "https://www.openbid.co.za/:path*",
        permanent: true,
      },
      // Services had a second page in the workspace. Each request keeps its address under it.
      { source: "/workspace/services", destination: "/services", permanent: true },
      // Pages of services we no longer offer.
      ...Object.keys(RETIRED_SERVICES).map((slug) => ({ source: `/services/${slug}`, destination: retiredServicePath(slug), permanent: true })),
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

// Gives `next dev` access to Cloudflare bindings (KV etc.) declared in wrangler.jsonc.
initOpenNextCloudflareForDev();

export default nextConfig;
