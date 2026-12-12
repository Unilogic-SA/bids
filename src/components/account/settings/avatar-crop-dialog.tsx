"use client"

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { IconMinus, IconPlus } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { AVATAR_MAX_BYTES, AVATAR_SIZE } from "@/lib/profile/avatar"
import { InlineStatus } from "./settings-layout"

/** Edge of the square crop area on screen, in CSS pixels. */
const FRAME = 272
const MAX_ZOOM = 4

type Loaded = { image: HTMLImageElement; width: number; height: number }
type Offset = { x: number; y: number }

/**
 * Lets someone centre and zoom a photo inside a circle, then hands back a
 * square WebP (or JPEG where the browser can't make WebP) small enough for the
 * avatars bucket. Drag or use the arrow keys to move; the slider, +/- or the
 * mouse wheel zoom.
 */
export function AvatarCropDialog({
  file,
  onCancel,
  onSave,
}: {
  file: File | null
  onCancel: () => void
  /** Uploads the cropped photo; resolves to an error message, or null when saved. */
  onSave: (photo: Blob) => Promise<string | null>
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState("")
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 })
  const [saving, setSaving] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; from: Offset } | null>(null)

  useEffect(() => {
    if (!file) return
    let live = true
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      if (!live) return
      if (!image.naturalWidth || !image.naturalHeight) return setError("That photo could not be read. Try another image.")
      setLoaded({ image, width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => live && setError("That photo could not be read. Try a JPEG, PNG or WebP image.")
    image.src = url
    return () => {
      live = false
      URL.revokeObjectURL(url)
      setLoaded(null)
      setError("")
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setSaving(false)
    }
  }, [file])

  const base = loaded ? FRAME / Math.min(loaded.width, loaded.height) : 1
  const scale = base * zoom
  const clamp = (next: Offset, atScale = scale): Offset => {
    if (!loaded) return next
    const maxX = Math.max(0, (loaded.width * atScale - FRAME) / 2)
    const maxY = Math.max(0, (loaded.height * atScale - FRAME) / 2)
    return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) }
  }
  const zoomTo = (value: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, value))
    const ratio = next / zoom
    setZoom(next)
    setOffset((current) => clamp({ x: current.x * ratio, y: current.y * ratio }, base * next))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (saving || !loaded) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: offset }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    setOffset(clamp({ x: start.from.x + event.clientX - start.x, y: start.from.y + event.clientY - start.y }))
  }
  const endDrag = () => {
    drag.current = null
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 32 : 8
    const moves: Record<string, Offset> = { ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } }
    if (moves[event.key]) {
      event.preventDefault()
      setOffset((current) => clamp({ x: current.x + moves[event.key].x, y: current.y + moves[event.key].y }))
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault()
      zoomTo(zoom + 0.25)
    } else if (event.key === "-") {
      event.preventDefault()
      zoomTo(zoom - 0.25)
    }
  }

  const save = async () => {
    if (!loaded || saving) return
    setSaving(true)
    setError("")
    try {
      const photo = await cropToBlob(loaded, scale, offset)
      const failure = await onSave(photo)
      if (failure) setError(failure)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your photo could not be prepared. Try another image.")
    } finally {
      setSaving(false)
    }
  }

  const width = loaded ? loaded.width * scale : 0
  const height = loaded ? loaded.height * scale : 0

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent className="sm:max-w-sm" onWheel={(event) => loaded && !saving && zoomTo(zoom - event.deltaY / 400)}>
        <DialogHeader>
          <DialogTitle className="font-heading text-base font-medium">Position your photo</DialogTitle>
          <DialogDescription>Drag to centre your face in the circle, and zoom to fit.</DialogDescription>
        </DialogHeader>
        <div className="grid justify-items-center gap-4">
          <div
            role="application"
            tabIndex={0}
            aria-label="Photo position. Drag, or use the arrow keys to move and plus or minus to zoom."
            className="relative touch-none overflow-hidden rounded-xl bg-muted outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[ready=true]:cursor-grab data-[ready=true]:active:cursor-grabbing"
            data-ready={Boolean(loaded) && !saving}
            style={{ width: FRAME, height: FRAME }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onKeyDown}
          >
            {loaded ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file, never optimised
              <img
                src={loaded.image.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{ width, height, left: FRAME / 2 + offset.x - width / 2, top: FRAME / 2 + offset.y - height / 2 }}
              />
            ) : error ? null : (
              <span className="absolute inset-0 grid place-items-center">
                <Spinner />
              </span>
            )}
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] ring-2 ring-white/80" />
          </div>
          <div className="flex w-full max-w-[17rem] items-center gap-2">
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom out" disabled={!loaded || saving || zoom <= 1} onClick={() => zoomTo(zoom - 0.25)}>
              <IconMinus />
            </Button>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!loaded || saving}
              aria-label="Zoom"
              onChange={(event) => zoomTo(Number(event.target.value))}
              className="h-11 min-w-0 flex-1 accent-primary"
            />
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom in" disabled={!loaded || saving || zoom >= MAX_ZOOM} onClick={() => zoomTo(zoom + 0.25)}>
              <IconPlus />
            </Button>
          </div>
          {error ? <InlineStatus status={{ kind: "error", message: error }} className="w-full" /> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={!loaded || saving} onClick={() => void save()}>
            {saving ? <Spinner /> : null}
            {saving ? "Saving…" : "Save photo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Draws the part of the photo inside the frame onto a square canvas and encodes it. */
async function cropToBlob({ image, width, height }: Loaded, scale: number, offset: Offset) {
  const left = FRAME / 2 + offset.x - (width * scale) / 2
  const top = FRAME / 2 + offset.y - (height * scale) / 2
  const canvas = document.createElement("canvas")
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Your photo could not be prepared. Try another image.")
  // Transparent images get a white background, as JPEG has no transparency.
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.drawImage(image, -left / scale, -top / scale, FRAME / scale, FRAME / scale, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  for (const quality of [0.86, 0.72, 0.58]) {
    let blob = await encode(canvas, "image/webp", quality)
    // Older Safari can't encode WebP and quietly returns PNG instead.
    if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg", quality)
    if (blob && blob.size <= AVATAR_MAX_BYTES) return blob
  }
  throw new Error("That photo is too detailed to save. Try another image.")
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}
