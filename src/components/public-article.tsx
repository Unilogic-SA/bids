import type { ReactNode } from "react"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { PageHeader, PAGE_CONTAINER, PAGE_MAIN } from "@/components/page-header"
import { cn } from "@/lib/utils"

export function PublicArticle({
  title,
  description,
  path,
  children,
  parent,
}: {
  title: string
  description: string
  path: string
  children: ReactNode
  parent?: { name: string; path: string }
}) {
  return (
    <>
      <PageHeader
        trail={
          <SeoBreadcrumbs
            items={[
              { name: "Discover tenders", path: "/" },
              ...(parent ? [parent] : []),
              { name: title, path },
            ]}
          />
        }
        title={title}
        description={description}
      />
      {/* Reading width, but starting at the same left edge as every other page. */}
      <main className={cn(PAGE_CONTAINER, PAGE_MAIN)}>
        <div className="max-w-3xl space-y-8 article-text [&_h2]:mb-3 [&_h2]:article-heading [&_p+p]:mt-3 [&_a]:link-text [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5">
          {children}
        </div>
      </main>
      <PublicFooter />
    </>
  )
}
