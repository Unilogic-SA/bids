import Link from "next/link"
import { PublicArticle } from "@/components/public-article"
import { pageMetadata } from "@/lib/seo"
import { copy } from "@/lib/content/copy"
const title = copy("about.title")
const description = copy("about.description")
export const metadata = pageMetadata(title, description, "/about")
export default function Page() {
  return (
    <PublicArticle title={title} description={description} path="/about">
      <section>
        <h2>{copy("about.independent.heading")}</h2>
        <p>{copy("about.independent.body")}</p>
      </section>
      <section>
        <h2>Official source information</h2>
        <p>
          Our catalogue uses National Treasury’s{" "}
          <a href="https://ocds-api.etenders.gov.za/api/OCDSReleases">eTenders OCDS releases API</a>{" "}
          and available eTenders notice information. The{" "}
          <a href="https://www.etenders.gov.za/Home/About">official eTenders portal</a> publishes
          notices, documents and amendments. OpenBids organises this source information; it does not
          issue the tenders.
        </p>
        <p>
          Coverage depends on what the source publishes and what has synchronised successfully.
          OpenBids does not claim to include every procurement opportunity or every amendment
          immediately. Check the official notice and document pack before responding.
        </p>
      </section>
      <section>
        <h2>{copy("about.dates.heading")}</h2>
        <p>{copy("about.dates.body1")}</p>
        <p>{copy("about.dates.body2")}</p>
      </section>
      <section>
        <h2>{copy("about.grouping.heading")}</h2>
        <p>{copy("about.grouping.body1")}</p>
        <p>{copy("about.grouping.body2")}</p>
      </section>
      <section>
        <h2>{copy("about.documents.heading")}</h2>
        <p>{copy("about.documents.body1")}</p>
        <p>{copy("about.documents.body2")}</p>
      </section>
      <section>
        <h2>Corrections</h2>
        <p>
          For an official requirement or deadline, contact the issuing buyer using the details in
          the tender pack. Public listing errors can be reported through the{" "}
          <a href="https://github.com/Unilogic-SA/bids/issues">OpenBids issue tracker</a>; include
          the reference and source link, and do not post personal information or private workspace
          content.
        </p>
      </section>
      <p>
        <Link href="/guides">Read the preparation guides</Link> or{" "}
        <Link href="/tenders">browse current opportunities</Link>.
      </p>
    </PublicArticle>
  )
}
