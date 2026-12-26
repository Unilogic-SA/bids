/**
 * A person's signature, kept only in this browser. It never reaches our server
 * by itself: only the PDFs it is placed on do, when they are saved to a bid.
 */
type SignatureStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">
const PNG = "data:image/png;base64,"
const MAX_LENGTH = 1_000_000

/** Named after the account, so someone else signing in on this computer starts without one. */
const key = (userId: string) => `openbids:signature:v1:${userId}`

export function readSignature(storage: SignatureStorage | null, userId: string) {
  try {
    const value = storage?.getItem(key(userId))
    return value?.startsWith(PNG) ? value : null
  } catch {
    return null
  }
}

/** False when this browser can't keep it: it still works until the page closes. */
export function storeSignature(storage: SignatureStorage | null, userId: string, dataUrl: string) {
  if (!storage || !dataUrl.startsWith(PNG) || dataUrl.length > MAX_LENGTH) return false
  try {
    storage.setItem(key(userId), dataUrl)
    return true
  } catch {
    return false
  }
}

export function clearSignature(storage: SignatureStorage | null, userId: string) {
  try {
    storage?.removeItem(key(userId))
  } catch {
    /* Storage blocked: nothing was kept. */
  }
}

export function pngBytes(dataUrl: string) {
  return Uint8Array.from(atob(dataUrl.slice(PNG.length)), (letter) => letter.charCodeAt(0))
}

type Pixels = { data: Uint8ClampedArray; width: number; height: number }

/** Clears the paper from a photo or scan of a signature: light pixels fade out, ink stays. */
export function clearPaper({ data }: Pixels) {
  for (let at = 0; at < data.length; at += 4) {
    const light = 0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2]
    // Ink is under 120, paper over 200, and the edges in between keep their softness.
    data[at + 3] = Math.round(data[at + 3] * Math.min(1, Math.max(0, (200 - light) / 80)))
  }
}

/** The part of the picture with ink on it, or null when there is none. */
export function inkBounds({ data, width, height }: Pixels) {
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}
