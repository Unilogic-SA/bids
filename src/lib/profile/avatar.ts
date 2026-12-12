/**
 * Profile photos: a person's own picture, shown wherever their initials would
 * be. Separate from a workspace's quote logo, which lives in Quotes settings.
 *
 * Files sit in the public "avatars" Supabase Storage bucket as
 * `<user id>/<random uuid>.(webp|jpg)`. A new photo is always a new file, so a
 * URL never changes content and can be cached for a year.
 */

export const AVATAR_BUCKET = "avatars"
/** Square edge in pixels of the stored photo; sharp at 3x on the largest avatar. */
export const AVATAR_SIZE = 512
/** Matches the bucket's file_size_limit. */
export const AVATAR_MAX_BYTES = 524_288
/** What people may pick before we crop and shrink it in the browser. */
export const AVATAR_SOURCE_MAX_BYTES = 15_000_000
export const AVATAR_SOURCE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const

export type AvatarType = "image/webp" | "image/jpeg"

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"

/** True when the path is a photo inside this person's own folder. */
export function isOwnAvatarPath(userId: string, path: string) {
  return new RegExp(`^${userId}/${UUID}\\.(webp|jpg)$`).test(path) && new RegExp(`^${UUID}$`).test(userId)
}

export function newAvatarPath(userId: string, type: AvatarType, id: string = crypto.randomUUID()) {
  return `${userId}/${id}.${type === "image/webp" ? "webp" : "jpg"}`
}

/** The public URL for a stored photo, or null when there is none. */
export function avatarUrl(path: string | null | undefined, base = process.env.NEXT_PUBLIC_SUPABASE_URL) {
  if (!path || !base || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/.test(path)) return null
  return `${base.replace(/\/+$/, "")}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`
}

/**
 * The image type its first bytes prove, or null. The server checks this so a
 * file named .webp that is really something else is refused.
 */
export function sniffAvatarType(bytes: Uint8Array): AvatarType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg"
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp"
  return null
}

/** Up to two letters for an avatar when there is no photo. */
export function avatarInitials(name: string) {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "?").slice(0, 2)
  return letters.toUpperCase() || "?"
}
