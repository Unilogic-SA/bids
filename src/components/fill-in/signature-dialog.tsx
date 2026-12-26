"use client"

import { useEffect, useRef, useState, type PointerEvent } from "react"
import { IconUpload } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import { clearPaper, inkBounds } from "@/lib/fill-in/signature"

/** Drawn larger than it is placed, so it prints sharp. */
const PAD = { width: 1200, height: 480 }
const MAX_PICTURE = 25 * 1024 * 1024

/** Cuts a picture to its ink. Null when there is none. */
function cutToInk(canvas: HTMLCanvasElement, paper: boolean) {
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
  if (paper) {
    clearPaper(pixels)
    context.putImageData(pixels, 0, 0)
  }
  const ink = inkBounds(pixels)
  if (!ink) return null
  const cut = document.createElement("canvas")
  cut.width = ink.width
  cut.height = ink.height
  cut.getContext("2d")!.drawImage(canvas, -ink.x, -ink.y)
  return cut.toDataURL("image/png")
}

async function readPicture(file: File) {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, PAD.width / picture.width, PAD.width / picture.height)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(picture.height * scale))
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return cutToInk(canvas, true)
}

/** Draw a signature, or upload a picture of one. It is handed over as a PNG and stays in this browser. */
export function SignatureDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; onDone: (png: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Your signature</DialogTitle>
          <DialogDescription>Draw it below, or upload a photo of it on white paper. It’s kept in this browser only.</DialogDescription>
        </DialogHeader>
        <SignaturePad onDone={onDone} />
      </DialogContent>
    </Dialog>
  )
}

function SignaturePad({ onDone }: { onDone: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [drawn, setDrawn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const context = canvas.current!.getContext("2d", { willReadFrequently: true })!
    context.lineWidth = 7
    context.lineCap = "round"
    context.lineJoin = "round"
    context.strokeStyle = context.fillStyle = "#000000"
  }, [])

  function at(event: { clientX: number; clientY: number }) {
    const box = canvas.current!.getBoundingClientRect()
    return { x: ((event.clientX - box.left) * PAD.width) / box.width, y: ((event.clientY - box.top) * PAD.height) / box.height }
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = (last.current = at(event))
    const context = canvas.current!.getContext("2d")!
    context.beginPath()
    context.arc(point.x, point.y, 3.5, 0, Math.PI * 2)
    context.fill()
    setDrawn(true)
    setError(null)
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!last.current) return
    const context = canvas.current!.getContext("2d")!
    // Fast strokes come as several points in one event.
    const events = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const each of events.length ? events : [event]) {
      const point = at(each)
      context.beginPath()
      context.moveTo(last.current.x, last.current.y)
      context.lineTo(point.x, point.y)
      context.stroke()
      last.current = point
    }
  }

  function clear() {
    canvas.current!.getContext("2d")!.clearRect(0, 0, PAD.width, PAD.height)
    setDrawn(false)
  }

  function done() {
    const png = cutToInk(canvas.current!, false)
    if (png) onDone(png)
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setError(null)
    if (file.size > MAX_PICTURE) return setError("That picture is too large. Choose one under 25 MB.")
    const png = await readPicture(file).catch(() => undefined)
    if (png) onDone(png)
    else setError(png === null ? "No signature showed up in that picture. Try a darker one on white paper." : "That picture could not be opened. Try a JPG or PNG.")
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        {/* Paper is white in dark mode too: the ink is black. */}
        <canvas
          ref={canvas}
          width={PAD.width}
          height={PAD.height}
          aria-label="Draw your signature here"
          role="img"
          className="aspect-[5/2] w-full cursor-crosshair touch-none rounded-lg bg-white ring-1 ring-border"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </div>
      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="outline" onClick={() => picker.current!.click()}>
          <IconUpload data-icon="inline-start" />
          Upload a photo
        </Button>
        <input
          ref={picker}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            void upload(event.target.files?.[0])
            event.target.value = ""
          }}
        />
        <div className="flex gap-2 max-sm:flex-col-reverse">
          <Button type="button" variant="outline" disabled={!drawn} onClick={clear}>
            Clear
          </Button>
          <Button type="button" disabled={!drawn} onClick={done}>
            Use signature
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}
