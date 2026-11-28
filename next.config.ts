import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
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
