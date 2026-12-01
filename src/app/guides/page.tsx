import Link from "next/link"

import { PublicArticle } from "@/components/public-article"
import { GUIDES, guidePath } from "@/lib/tenders/guides"
import { pageMetadata } from "@/lib/seo"
import { cn } from "cn"

const title = "Tender preparation guides"
const description =
  "Practical guides to reading public procurement notices, preparing a response and keeping track of deadlines."
export const metadata = pageMetadata(title, description, "/guides")

// The checklist is the guide most visitors need first, so it leads the list.
const LEAD_GUIDE = "tender-response-checklist"

export default function Page() {
  const guides = [
    ...GUIDES.filter((guide) => guide.slug === LEAD_GUIDE),
    ...GUIDES.filter((guide) => guide.slug !== LEAD_GUIDE),
  ]
  return (
    <PublicArticle title={title} description={description} path="/guides">
      <ul className="list-none! space-y-0! divide-y border-y pl-0!">
        {guides.map((guide, index) => {
          const lead = index === 0 && guide.slug === LEAD_GUIDE
          return (
            <li key={guide.slug} className="pl-0!">
              <Link
                href={guidePath(guide.slug)}
                className={cn(
                  "group -mx-2 flex flex-col gap-1 rounded-md px-2 no-underline! outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                  lead ? "py-5" : "py-4"
                )}
              >
                {lead ? (
                  <span className="text-xs font-medium text-muted-foreground">Start here</span>
                ) : null}
                <span
                  className={cn(
                    "font-medium text-foreground underline-offset-4 group-hover:underline",
                    lead ? "text-lg leading-7 tracking-tight" : "text-sm leading-6"
                  )}
                >
                  {guide.title}
                </span>
                <span className="text-sm leading-6 text-muted-foreground">{guide.description}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </PublicArticle>
  )
}
