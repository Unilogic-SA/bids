import {
  IconBook,
  IconBuilding,
  IconCloudUpload,
  IconExternalLink,
  IconFileText,
  IconHistory,
  IconHome,
  IconMessageHeart,
  IconMessages,
  IconPhoto,
  IconShieldLock,
  IconSpeakerphone,
  IconTypography,
  IconUsers,
  type Icon,
} from "@tabler/icons-react"

import type { Waiting } from "./updates"

export type AdminNavItem = { href: string; label: string; icon: Icon; waiting?: keyof Waiting; newTab?: boolean }

const HOME: AdminNavItem = { href: "/admin", label: "Home", icon: IconHome }
const REQUESTS: AdminNavItem = { href: "/admin/requests", label: "Requests", icon: IconMessages, waiting: "requests" }
const FEEDBACK: AdminNavItem = { href: "/admin/feedback", label: "Feedback", icon: IconMessageHeart, waiting: "feedback" }
const PEOPLE: AdminNavItem = { href: "/admin/people", label: "People", icon: IconUsers }
const TENDERS: AdminNavItem = { href: "/admin/tenders", label: "Tenders", icon: IconFileText }
const WORKSPACES: AdminNavItem = { href: "/admin/workspaces", label: "Workspaces", icon: IconBuilding }

const SITE: AdminNavItem[] = [
  { href: "/admin/notice", label: "Notice", icon: IconSpeakerphone },
  { href: "/admin/content/copy", label: "Site copy", icon: IconTypography },
  { href: "/admin/content/guides", label: "Guides", icon: IconBook },
  { href: "/admin/content/images", label: "Images", icon: IconPhoto },
  { href: "/admin/content/publish", label: "Publish", icon: IconCloudUpload },
]
const SYSTEM: AdminNavItem[] = [
  { href: "/admin/log", label: "Log", icon: IconHistory },
  { href: "/admin/security", label: "Security", icon: IconShieldLock },
  { href: "/", label: "View site", icon: IconExternalLink, newTab: true },
]

/** The sidebar: what needs doing, who it's for, the public site, then the admin itself. */
export const ADMIN_NAV: { label?: string; items: AdminNavItem[] }[] = [
  { items: [HOME, REQUESTS, FEEDBACK] },
  { label: "Customers", items: [PEOPLE, WORKSPACES] },
  { label: "Site", items: [TENDERS, ...SITE] },
]
export const ADMIN_SYSTEM_NAV = SYSTEM

/** Phones: the four used most sit in the bottom bar, the rest behind "More". */
export const ADMIN_TABS = [HOME, REQUESTS, PEOPLE, TENDERS]
export const ADMIN_MORE: { label: string; items: AdminNavItem[] }[] = [
  { label: "Customers", items: [FEEDBACK, WORKSPACES] },
  { label: "Site", items: SITE },
  { label: "Admin", items: SYSTEM },
]

export function isCurrent(pathname: string, href: string) {
  if (href === "/admin" || href === "/") return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}
