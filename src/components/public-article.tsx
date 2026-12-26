import type { ReactNode } from "react"
import { SeoBreadcrumbs } from "@/components/seo-breadcrumbs"
import { PublicFooter } from "@/components/public-footer"
import { PageHeader, PAGE_CONTAINER } from "@/components/page-header"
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
      <main className={cn(PAGE_CONTAINER, "py-6 md:py-8")}>
        <div className="max-w-3xl space-y-6 text-sm leading-7 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_p+p]:mt-3 [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5">
          {children}
        </div>
      </main>
      <PublicFooter />
    </>
  )
}
