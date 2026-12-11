import {
  IconBolt,
  IconBuildingSkyscraper,
  IconCrane,
  IconDeviceDesktop,
  IconServer,
  IconShieldLock,
  IconSpeakerphone,
  IconSpray,
  IconTrain,
  type Icon,
} from "@tabler/icons-react"

import type { TenderCollection } from "@/lib/tenders/directory"
import { cn } from "@/lib/utils"

/** Standard provincial abbreviations; National uses the country code. */
const PROVINCE_CODES: Record<string, string> = {
  Gauteng: "GP",
  "Western Cape": "WC",
  "KwaZulu-Natal": "KZN",
  "Eastern Cape": "EC",
  "Free State": "FS",
  Limpopo: "LP",
  Mpumalanga: "MP",
  "North West": "NW",
  "Northern Cape": "NC",
  National: "ZA",
}

const COLLECTION_ICONS: Record<string, Icon> = {
  "information-technology": IconDeviceDesktop,
  marketing: IconSpeakerphone,
  construction: IconCrane,
  security: IconShieldLock,
  cleaning: IconSpray,
  eskom: IconBolt,
  transnet: IconTrain,
  "city-of-cape-town": IconBuildingSkyscraper,
  sita: IconServer,
  "city-of-tshwane": IconBuildingSkyscraper,
  ethekwini: IconBuildingSkyscraper,
}

/**
 * The brand-tinted tile that identifies a collection: the province's
 * abbreviation, or an icon for an industry or buyer. Decorative; the
 * collection's name always sits beside it.
 */
export function CollectionMark({
  collection,
  size = "default",
  className,
}: {
  collection: Pick<TenderCollection, "kind" | "slug" | "province">
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  const code = collection.province ? PROVINCE_CODES[collection.province] : undefined
  const MarkIcon = code ? undefined : COLLECTION_ICONS[collection.slug]

  return (
    <span
      aria-hidden="true"
      data-slot="collection-mark"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md bg-primary/10 font-mono font-semibold tracking-tight text-primary transition-colors dark:bg-primary/30 dark:text-chart-1",
        size === "sm" && "size-5 rounded-sm text-[9px] [&_svg]:size-3",
        size === "default" && "size-8 text-[11px] [&_svg]:size-4",
        size === "lg" && "size-11 rounded-lg text-sm [&_svg]:size-5",
        className
      )}
    >
      {code ?? (MarkIcon ? <MarkIcon /> : null)}
    </span>
  )
}
