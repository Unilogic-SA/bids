import Link from "next/link"
import { IconChevronRight } from "@tabler/icons-react"

import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { PublicArticle } from "@/components/public-article"
import { PublicFaq, type PublicFaqItem } from "@/components/public-faq"
import { GUIDES, guidePath } from "@/lib/tenders/guides"
import { pageMetadata } from "@/lib/seo"

const title = "Tender preparation guides"
const description =
  "Practical guides to reading public procurement notices, preparing a response and keeping track of deadlines."
export const metadata = pageMetadata(title, description, "/guides")

const FAQ: PublicFaqItem[] = [
  {
    question: "Where do I find the tender documents?",
    answer:
      "Each tender page lists the documents the source publishes, with a link to the official notice. Read every attachment and amendment together; the summary does not replace the pack.",
  },
  {
    question: "What is the difference between an RFQ and an RFP?",
    answer:
      "An RFQ generally asks for a quotation against a described need. An RFP generally asks for an approach as well as commercial terms. The pack, not the label, sets what the response needs.",
  },
  {
    question: "What if a briefing is compulsory?",
    answer:
      "Check its date, venue and registration steps early. A briefing can fall well before the closing date, and missing information is not proof that no briefing applies.",
  },
  {
    question: "Which time zone are closing times in?",
    answer:
      "OpenBids shows times in South African Standard Time (SAST). Record the absolute date and time from the official notice and recheck it for amendments before you submit.",
  },
  {
    question: "Does OpenBids check whether I am eligible?",
    answer:
      "No. Collections, filters and checklists help you find and organise opportunities. Eligibility is set by the buyer’s requirements in the tender pack.",
  },
]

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
      <PublicFaq
        id="guides-faq"
        title="Common questions"
        description="Quick answers for preparing a response. Open a guide above for the full steps."
        items={FAQ}
        aside={<Link href="/about">About OpenBids and our sources</Link>}
      />
    </PublicArticle>
  )
}
