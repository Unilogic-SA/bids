import {
  IconBackhoe,
  IconBuilding,
  IconFileCertificate,
  IconGlassFull,
  IconReceiptTax,
  IconScale,
  IconShieldCheck,
  type Icon,
} from "@tabler/icons-react"

import type { ServiceIcon as ServiceIconName } from "@/lib/services/catalogue"

const ICONS: Record<ServiceIconName, Icon> = {
  IconBackhoe,
  IconBuilding,
  IconFileCertificate,
  IconGlassFull,
  IconReceiptTax,
  IconScale,
  IconShieldCheck,
}

export function ServiceIcon({ name, className }: { name: ServiceIconName; className?: string }) {
  const Glyph = ICONS[name]
  return <Glyph aria-hidden="true" stroke={1.5} className={className} />
}
