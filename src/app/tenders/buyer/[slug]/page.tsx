import { BuyerPage, buyerMetadata, type BuyerPageProps } from "@/components/buyer-page"

export const dynamic = "force-dynamic"

export function generateMetadata(props: BuyerPageProps) {
  return buyerMetadata(props)
}

export default function Page(props: BuyerPageProps) {
  return <BuyerPage {...props} />
}
