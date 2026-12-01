import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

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
