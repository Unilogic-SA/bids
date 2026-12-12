import assert from "node:assert/strict"
import { test } from "node:test"
import { avatarInitials, avatarUrl, isOwnAvatarPath, newAvatarPath, sniffAvatarType } from "./avatar"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const FILE = "0f8fad5b-d9cb-469f-a165-70867728950e"

test("new photo paths live in the owner's folder with the right extension", () => {
  assert.equal(newAvatarPath(A, "image/webp", FILE), `${A}/${FILE}.webp`)
  assert.equal(newAvatarPath(A, "image/jpeg", FILE), `${A}/${FILE}.jpg`)
  assert.ok(isOwnAvatarPath(A, newAvatarPath(A, "image/webp")))
  assert.equal(isOwnAvatarPath(B, `${A}/${FILE}.webp`), false)
  assert.equal(isOwnAvatarPath(A, `${A}/../${FILE}.webp`), false)
  assert.equal(isOwnAvatarPath(A, `${A}/${FILE}.png`), false)
  assert.equal(isOwnAvatarPath(".*", `${A}/${FILE}.webp`), false)
})

test("photo URLs point at the public avatars bucket and refuse odd paths", () => {
  assert.equal(avatarUrl(`${A}/${FILE}.webp`, "https://x.supabase.co/"), `https://x.supabase.co/storage/v1/object/public/avatars/${A}/${FILE}.webp`)
  assert.equal(avatarUrl(null, "https://x.supabase.co"), null)
  assert.equal(avatarUrl(`${A}/${FILE}.webp`, undefined), null)
  assert.equal(avatarUrl("../secret", "https://x.supabase.co"), null)
  assert.equal(avatarUrl(`${A}/${FILE}.webp?x=1`, "https://x.supabase.co"), null)
})

test("only real JPEG and WebP bytes are accepted", () => {
  assert.equal(sniffAvatarType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])), "image/jpeg")
  const webp = new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ")
  assert.equal(sniffAvatarType(webp), "image/webp")
  assert.equal(sniffAvatarType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), null)
  assert.equal(sniffAvatarType(new TextEncoder().encode("<svg onload=alert(1)>")), null)
  assert.equal(sniffAvatarType(new Uint8Array()), null)
})

test("initials fall back sensibly", () => {
  assert.equal(avatarInitials("Mbasa Mesuli"), "MM")
  assert.equal(avatarInitials("thandi@example.co.za"), "TH")
  assert.equal(avatarInitials("Ann Marie Lee"), "AL")
  assert.equal(avatarInitials(""), "?")
})
