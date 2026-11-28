import Link from "next/link"
import { IconChevronRight } from "@tabler/icons-react"

import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { PublicArticle } from "@/components/public-article"
import { GUIDES, guidePath } from "@/lib/tenders/guides"
import { pageMetadata } from "@/lib/seo"

const title = "Tender preparation guides"
const description =
  "Practical guides to reading public procurement notices, preparing a response and keeping track of deadlines."
export const metadata = pageMetadata(title, description, "/guides")

export default function Page() {
  return (
    <PublicArticle title={title} description={description} path="/guides">
      <ItemGroup className="gap-2">
        {GUIDES.map((guide) => (
          <Item key={guide.slug} asChild variant="outline" className="no-underline! hover:bg-muted/50">
            <Link href={guidePath(guide.slug)}>
              <ItemContent>
                <ItemTitle className="text-sm">{guide.title}</ItemTitle>
                <ItemDescription className="line-clamp-none">{guide.description}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <IconChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
              </ItemActions>
            </Link>
          </Item>
        ))}
      </ItemGroup>
    </PublicArticle>
  )
}
