"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { avatarInitials } from "@/lib/profile/avatar"
import { cn } from "@/lib/utils"

/**
 * A person's avatar: their profile photo when they have one, otherwise their
 * initials. Initials also show while the photo loads or if it fails to load.
 */
export function UserAvatar({
  name,
  src,
  className,
  fallbackClassName,
  size,
  label,
  title,
}: {
  name: string
  src?: string | null
  className?: string
  fallbackClassName?: string
  size?: "default" | "sm" | "lg"
  /** Read out instead of the initials, e.g. "Assigned to Thandi". */
  label?: string
  title?: string
}) {
  // Keyed on the photo so a removed or replaced photo starts fresh: Radix
  // keeps the old image's "loaded" state otherwise, which hides the initials.
  return (
    <Avatar key={src ?? "initials"} size={size} className={className} title={title}>
      {src ? <AvatarImage src={src} alt={label ?? ""} referrerPolicy="no-referrer" draggable={false} /> : null}
      <AvatarFallback aria-label={label} className={cn("font-medium", fallbackClassName)}>
        {avatarInitials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
