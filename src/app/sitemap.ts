import type { MetadataRoute } from "next"
import { absoluteUrl, getTenderLastModified, isTenderIndexable } from "@/lib/seo"
import { buildTenderPath } from "@/lib/tenders/format"
import { getTenderSitemapItems } from "@/lib/tenders/query"
import {
  BUYERS_INDEX_PATH,
  TENDER_COLLECTIONS,
  buyerPath,
  collectionPath,
} from "@/lib/tenders/directory"
import { getBuyerDirectory } from "@/lib/tenders/buyer-query"
import { GUIDES } from "@/lib/content/guides"
import { guidePath } from "@/lib/tenders/guides"
import { SERVICES, servicePath } from "@/lib/services/catalogue"

// Rebuilt at most once an hour instead of on every crawler request.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Fail visibly instead of returning a successful, almost-empty sitemap.
  const tenders = await getTenderSitemapItems()
  if (!tenders.length) console.warn("seo_sitemap_empty_active_catalog")
  // Only buyers that meet the page rule; the rest are noindex.
  const buyers = (await getBuyerDirectory()).filter((buyer) => buyer.indexable)
  const staticPaths = [
    "/",
    "/tenders",
    "/guides",
    "/services",
    "/about",
    "/privacy",
    "/terms",
    ...TENDER_COLLECTIONS.map(collectionPath),
    BUYERS_INDEX_PATH,
    ...buyers.map((buyer) => buyerPath(buyer.slug)),
    ...SERVICES.map((service) => servicePath(service.slug)),
  ]
  return [
    ...staticPaths.map((path) => ({ url: absoluteUrl(path) })),
    ...GUIDES.map((guide) => ({
      url: absoluteUrl(guidePath(guide.slug)),
      lastModified: new Date(guide.updated),
    })),
    ...tenders.filter(isTenderIndexable).map((tender) => ({
      url: absoluteUrl(tender.detail_path || buildTenderPath(tender.ocid)),
      lastModified: getTenderLastModified(tender),
    })),
  ]
}
