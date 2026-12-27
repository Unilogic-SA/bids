"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react"
import { flushSync } from "react-dom"
import { toast } from "sonner"
import { AnnotationLayer, AnnotationMenu, annotationPlugin, useAnnotation, useAnnotationEvent, useAnnotationState, type Annotation } from "@embedpdf/react/annotation"
import { FormLayer, formPlugin } from "@embedpdf/react/form"
import { historyPlugin, useHistory, useHistoryState } from "@embedpdf/react/history"
import { interactionPlugin } from "@embedpdf/react/interaction"
import { RenderLayer, renderPlugin } from "@embedpdf/react/render"
import { DocumentGate, useDocument, useDocuments, Viewer } from "@embedpdf/react/runtime"
import { Stage, stagePlugin, useStage, useStageEvent, useStageState } from "@embedpdf/react/stage"
import {
  IconArrowBackUp,
  IconArrowLeft,
  IconCheck,
  IconCircle,
  IconCursorText,
  IconDeviceFloppy,
  IconDownload,
  IconPencil,
  IconSignature,
  IconTrash,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react"

import { LoadFailure } from "@/components/load-failure"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { lockPdf, pdfEngine } from "@/lib/fill-in/engine"
import {
  boxAround,
  CIRCLE_SIZE,
  cleanText,
  SIGNATURE_WIDTH,
  TEXT_ANCHOR,
  TEXT_LINE,
  TEXT_SIZE,
  textBox,
  textSize,
  textStart,
  TICK_WIDTH,
  uprightRotation,
  type Point,
  type Turn,
} from "@/lib/fill-in/place"
import { pngBytes, readSignature, storeSignature } from "@/lib/fill-in/signature"
import { saveFile } from "@/lib/quotes/download"
import { SignatureDialog } from "./signature-dialog"

const HANDLES = { size: 8, hitSize: 24, stroke: null }
const NO_HANDLES = { size: 0, hitSize: 0, stroke: "transparent" }

const plugins = [
  stagePlugin({ zoom: { mode: "automatic" }, minZoom: 0.25, maxZoom: 5 }),
  interactionPlugin(),
  renderPlugin(),
  formPlugin(),
  annotationPlugin({ chrome: { rotationHandle: { enabled: false }, handles: HANDLES } }),
  historyPlugin(),
]

type Tool = "text" | "tick" | "circle" | "signature"
type PageRef = NonNullable<ReturnType<ReturnType<typeof useStage>["getPageAt"]>>["ref"]
type AnnotationRef = Annotation["ref"]
/** The text being typed, over the page: a new one, or one already placed. */
type Typing = { key: number; page: PageRef; start: Point; turn: Turn; text: string; placed?: { ref: AnnotationRef; text: string } }

export type FillInEditorProps = {
  /** Reads the PDF. Runs again on Retry. */
  load: () => Promise<Uint8Array>
  /** Shown at the top. */
  title: string
  /** What the downloaded copy is called. */
  downloadName: string
  /** Whose signature this browser keeps. */
  signer: string
  back: { href: string; label: string }
  /** Saves the copy where it belongs. False when it didn't: the work stays on screen. */
  onSave?: (bytes: Uint8Array) => Promise<boolean>
}

/** The Fill in screen: a PDF over the whole window, four things to put on it, and nothing else. */
export function FillInEditor(props: FillInEditorProps) {
  const [attempt, setAttempt] = useState(0)
  return <FillInViewer key={attempt} {...props} onRetry={() => setAttempt((value) => value + 1)} />
}

function FillInViewer({ onRetry, ...props }: FillInEditorProps & { onRetry: () => void }) {
  const { load } = props
  // Read once per mount: the viewer opens what it is first given.
  const [documents] = useState(() => [{ source: async () => ({ kind: "bytes" as const, bytes: await load() }) }])
  const waiting = (children: ReactNode) => (
    <>
      <TopBar title={props.title} back={<BackLink back={props.back} />} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6">{children}</div>
    </>
  )
  const failed = waiting(<LoadFailure className="max-w-md" onRetry={onRetry}>This document could not be opened.</LoadFailure>)
  return (
    // Over the whole window, menus included: a form needs the room, and there is one way out.
    <main className="fixed inset-0 z-40 flex flex-col bg-background">
      <Viewer engine={pdfEngine} plugins={plugins} initialDocuments={documents} accent="var(--primary)" renderError={() => failed}>
        <DocumentGate
          fallback={waiting(
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Spinner aria-hidden="true" />Opening the document…
            </p>,
          )}
          locked={() => waiting(<LockedByBuyer />)}
          error={() => failed}
        >
          <Editor {...props} />
        </DocumentGate>
      </Viewer>
    </main>
  )
}

function LockedByBuyer() {
  return (
    <Alert className="max-w-md">
      <AlertDescription>This file is locked by the buyer. Print it and fill it in by hand.</AlertDescription>
    </Alert>
  )
}

function TopBar({ title, back, children }: { title: string; back: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex min-h-12 shrink-0 items-center gap-2 border-b px-3 py-2">
      {back}
      <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h1>
      {children}
    </header>
  )
}

/** A plain link, not a page change inside the app, so the browser itself warns about unsaved work. */
function BackLink({ back, onClick }: { back: FillInEditorProps["back"]; onClick?: (event: { preventDefault: () => void }) => void }) {
  return (
    <Button asChild size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
      <a href={back.href} onClick={onClick} aria-label={`Back to ${back.label}`}>
        <IconArrowLeft data-icon="inline-start" />
        <span className="max-sm:sr-only">{back.label}</span>
      </a>
    </Button>
  )
}

const notAdded = () => toast.error("That could not be added. Try again.")

function Editor({ title, downloadName, signer, back, onSave }: FillInEditorProps) {
  const documents = useDocuments()
  const annotation = useAnnotation()
  const annotations = useAnnotationState((state) => state.status)
  const history = useHistory()
  const canUndo = useHistoryState((state) => state.canUndo)
  const changed = useDocument((document) => document.hasUnsavedChanges)
  const pageCount = useDocument((document) => document.pageCount)

  const [tool, setTool] = useState<Tool | null>("text")
  const [signature, setSignature] = useState(() => readSignature(storage(), signer))
  const [drawing, setDrawing] = useState(false)
  const [busy, setBusy] = useState<"save" | "download" | null>(null)
  const [leaving, setLeaving] = useState(false)
  // A download also settles the engine's own "changed" mark, though nothing reached the bid.
  const [owed, setOwed] = useState(false)
  const typing = useTyping()
  const unsaved = changed || owed || Boolean(typing.now?.text.trim())
  const released = useRef(false)

  useEffect(() => {
    if (!unsaved) return
    const hold = (event: BeforeUnloadEvent) => {
      if (!released.current) event.preventDefault()
    }
    window.addEventListener("beforeunload", hold)
    return () => window.removeEventListener("beforeunload", hold)
  }, [unsaved])

  const allowed = annotations === "loading" || (annotations === "ready" && annotation.canCreate())
  if (!allowed)
    return (
      <>
        <TopBar title={title} back={<BackLink back={back} />} />
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6"><LockedByBuyer /></div>
      </>
    )

  function chooseTool(value: string) {
    // Let go of whatever was picked, so the next press on the page adds something.
    annotation.selection.clear()
    if (value === "signature" && !signature) return setDrawing(true)
    setTool((value || null) as Tool | null)
  }

  async function save() {
    if (busy || !onSave) return false
    setBusy("save")
    try {
      await typing.finish()
      setOwed(true)
      const saved = await onSave(await documents.download())
      if (saved) setOwed(false)
      return saved
    } catch {
      toast.error("Your copy could not be saved. Try again.")
      return false
    } finally {
      setBusy(null)
    }
  }

  async function download() {
    if (busy) return
    setBusy("download")
    try {
      const owes = unsaved
      await typing.finish()
      const bytes = await documents.download()
      if (owes) setOwed(true)
      saveFile(new Blob([new Uint8Array(await lockPdf(bytes))], { type: "application/pdf" }), downloadName)
    } catch {
      toast.error("The PDF could not be created. Try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <TopBar
        title={title}
        back={
          <BackLink
            back={back}
            onClick={(event) => {
              if (!unsaved) return
              event.preventDefault()
              setLeaving(true)
            }}
          />
        }
      >
        <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void download()}>
          {busy === "download" ? <Spinner data-icon="inline-start" /> : <IconDownload data-icon="inline-start" />}
          <span className="max-sm:sr-only">Download</span>
        </Button>
        {onSave ? (
          <Button type="button" size="sm" disabled={Boolean(busy)} onClick={() => void save()}>
            {busy === "save" ? <Spinner data-icon="inline-start" /> : <IconDeviceFloppy data-icon="inline-start" />}
            Save to bid
          </Button>
        ) : null}
      </TopBar>

      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          <ToggleGroup type="single" size="sm" value={tool ?? ""} onValueChange={chooseTool} aria-label="What to add">
            <ToolItem value="text" label="Text" icon={<IconCursorText />} />
            <ToolItem value="tick" label="Tick" icon={<IconCheck />} />
            <ToolItem value="circle" label="Circle" icon={<IconCircle />} />
            <ToolItem value="signature" label="Signature" icon={<IconSignature />} />
          </ToggleGroup>
          {tool === "signature" ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => setDrawing(true)}>
              Change<span className="max-sm:sr-only"> signature</span>
            </Button>
          ) : null}
        </div>
        {/* Undo stays in view on the narrowest phone. */}
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" size="sm" variant="ghost" disabled={!canUndo} onClick={() => history.undo()}>
            <IconArrowBackUp data-icon="inline-start" />
            <span className="max-sm:sr-only">Undo</span>
          </Button>
          <ZoomButtons />
        </div>
      </div>

      <Paper tool={tool} signature={signature} typing={typing} onSigned={() => setTool(null)} />

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground">
        <p>Check how this buyer wants it returned. Some only accept handwriting.</p>
        <PageNumber count={pageCount} />
      </footer>

      <SignatureDialog
        open={drawing}
        onOpenChange={setDrawing}
        onDone={(png) => {
          setSignature(png)
          storeSignature(storage(), signer, png)
          setDrawing(false)
          setTool("signature")
        }}
      />
      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave without saving?</DialogTitle>
            <DialogDescription>What you’ve filled in since the last save will be lost.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                released.current = true
                window.location.assign(back.href)
              }}
            >
              Leave
            </Button>
            <Button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => {
                if (!onSave) return setLeaving(false)
                void save().then((saved) => {
                  setLeaving(false)
                  if (!saved) return
                  released.current = true
                  window.location.assign(back.href)
                })
              }}
            >
              {onSave ? "Save to bid" : "Stay"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ToolItem({ value, label, icon }: { value: Tool; label: string; icon: ReactNode }) {
  return (
    <ToggleGroupItem value={value} className="data-[state=on]:bg-primary/10 data-[state=on]:text-primary max-sm:[&>svg]:hidden">
      {icon}
      {label}
    </ToggleGroupItem>
  )
}

function ZoomButtons() {
  const stage = useStage()
  const zoom = useStageState((state) => state.zoomLevel)
  return (
    <div className="flex items-center max-sm:hidden">
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Zoom out" disabled={!stage.canZoomOut()} onClick={() => stage.zoomOut()}>
        <IconZoomOut />
      </Button>
      <span className="w-10 text-center text-xs text-muted-foreground tabular-nums">{Math.round(zoom * 100)}%</span>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Zoom in" disabled={!stage.canZoomIn()} onClick={() => stage.zoomIn()}>
        <IconZoomIn />
      </Button>
    </div>
  )
}

function PageNumber({ count }: { count: number }) {
  const index = useStageState((state) => state.currentPageIndex)
  return <p className="shrink-0 tabular-nums">Page {index + 1} of {count}</p>
}

/** What is being typed. One at a time; finishing puts it on the page in a single step, so Undo takes it off in one. */
function useTyping() {
  const annotation = useAnnotation()
  const [now, setNow] = useState<Typing | null>(null)
  const latest = useRef<Typing | null>(null)
  const count = useRef(0)
  const show = useCallback((next: Typing | null) => {
    latest.current = next
    setNow(next)
  }, [])
  const actions = useMemo(() => {
    const finish = async () => {
      const current = latest.current
      if (!current) return
      show(null)
      const text = cleanText(current.text)
      const { page, start, turn, placed } = current
      try {
        if (placed) {
          if (!text) await annotation.delete(placed.ref)
          else if (text !== placed.text) await annotation.update(placed.ref, { subtype: "free-text", contents: text, box: textBox(start, text, turn) })
        } else if (text)
          await annotation.create(
            page,
            {
              subtype: "free-text",
              box: textBox(start, text, turn),
              contents: text,
              fontFamily: "helvetica",
              fontSize: TEXT_SIZE,
              fontColor: "#000000",
              strokeWidth: 0,
              rotation: uprightRotation(turn),
            },
            undefined,
            { select: false },
          )
      } catch {
        // Kept on screen, so nothing typed is lost.
        if (!latest.current) show(current)
        notAdded()
      }
    }
    return {
      finish,
      cancel: () => show(null),
      write: (text: string) => latest.current && show({ ...latest.current, text }),
      begin: (next: Omit<Typing, "key">) => {
        void finish()
        // Focus has to follow in the same moment, or phones keep the keyboard away.
        flushSync(() => show({ ...next, key: ++count.current }))
      },
    }
  }, [annotation, show])
  return { now, ...actions }
}

function Paper({ tool, signature, typing, onSigned }: { tool: Tool | null; signature: string | null; typing: ReturnType<typeof useTyping>; onSigned: () => void }) {
  const stage = useStage()
  const annotation = useAnnotation()
  const surface = useRef<HTMLDivElement>(null)
  const pressed = useRef<{ x: number; y: number; id: number; free: boolean } | null>(null)
  const hovering = useAnnotationState((state) => Boolean(state.hovered))

  function edit(target: Annotation) {
    if (target.subtype !== "free-text") return
    const turn = ((360 - (target.rotation ?? 0)) % 360) as Turn
    const text = target.contents ?? ""
    annotation.selection.clear()
    typing.begin({ page: target.page, start: textStart(target.box, turn), turn, text, placed: { ref: target.ref, text } })
  }

  // Text keeps its size, so it moves but has nothing to pull.
  const picksText = useAnnotationState((state) => state.selected.some((item) => item.subtype === "free-text"))
  useEffect(() => annotation.updateSettings({ chrome: { handles: picksText ? NO_HANDLES : HANDLES } }), [annotation, picksText])

  // The built-in editor doesn't grow with the text, so ours takes over.
  useAnnotationEvent(
    (capability) => capability.onEditingChanged,
    ({ ref }) => {
      const target = ref && annotation.text.getEditing()
      if (!target) return
      void annotation.text.end().then(() => edit(target))
    },
  )

  function at(event: PointerEvent) {
    const box = surface.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return void (pressed.current = null)
    // The first press after something was picked only lets go of it.
    pressed.current = { x: event.clientX, y: event.clientY, id: event.pointerId, free: annotation.selection.getSelected().length === 0 }
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const start = pressed.current
    pressed.current = null
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return
    const hit = stage.getPageAt(at(event))
    if (!start.free || !tool || !hit || annotation.getAt(hit.ref, hit.point)) return void typing.finish()
    // A form's own boxes are filled in where they are.
    if ((event.target as HTMLElement).closest("input, textarea, select, button, [role=button], [role=checkbox], [role=radio], [role=combobox]")) return void typing.finish()
    const turn = hit.rotation as Turn
    if (tool === "text") return typing.begin({ page: hit.ref, start: hit.point, turn, text: "" })
    void typing.finish()
    void place(tool, hit.ref, hit.point, turn).catch(notAdded)
  }

  async function place(kind: Exclude<Tool, "text">, page: PageRef, point: Point, turn: Turn) {
    if (kind === "circle")
      return void (await annotation.create(
        page,
        { subtype: "circle", box: boxAround(point, CIRCLE_SIZE, turn), color: "#000000", strokeWidth: 1.2 },
        undefined,
        { select: false },
      ))
    const source = pngBytes(kind === "tick" ? tickPicture() : signature!)
    await annotation.stamps.place(
      { source, targetWidth: kind === "tick" ? TICK_WIDTH : SIGNATURE_WIDTH, name: kind === "tick" ? "Tick" : "Signature" },
      { page, center: point, rotation: uprightRotation(turn), select: kind === "signature" },
    )
    if (kind === "signature") onSigned()
  }

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("input, textarea, select")) return
    if (event.key === "Escape") annotation.selection.clear()
    else if ((event.key === "Delete" || event.key === "Backspace") && annotation.selection.getSelected().length) {
      event.preventDefault()
      void annotation.selection.delete()
    }
  }

  return (
    <div
      ref={surface}
      tabIndex={-1}
      className="relative min-h-0 flex-1 bg-muted outline-none"
      onPointerDownCapture={(event) => {
        if (!(event.target as HTMLElement).closest("[data-fill-in-ui]")) down(event)
      }}
      onPointerUpCapture={(event) => {
        if (!(event.target as HTMLElement).closest("[data-fill-in-ui]")) up(event)
      }}
      onKeyDown={keys}
    >
      <Stage
        style={{ height: "100%", ...(tool && !hovering ? { cursor: tool === "text" ? "text" : "crosshair" } : {}) }}
        overlay={
          <AnnotationMenu>
            <SelectedMenu onEdit={edit} />
          </AnnotationMenu>
        }
      >
        {() => (
          <>
            <RenderLayer />
            <FormLayer />
            <AnnotationLayer />
          </>
        )}
      </Stage>
      {typing.now ? <TypingBox key={typing.now.key} typing={typing.now} onWrite={typing.write} onDone={typing.finish} onCancel={typing.cancel} surface={surface} /> : null}
    </div>
  )
}

/** Over whatever is picked on the page. */
function SelectedMenu({ onEdit }: { onEdit: (annotation: Annotation) => void }) {
  const annotation = useAnnotation()
  const selected = useAnnotationState((state) => state.selected)
  const text = selected.length === 1 && selected[0].subtype === "free-text" ? selected[0] : null
  return (
    <div data-fill-in-ui="" className="flex items-center gap-0.5 rounded-lg bg-popover p-0.5 text-popover-foreground shadow-md ring-1 ring-border">
      {text ? (
        <Button type="button" size="sm" variant="ghost" onClick={() => onEdit(text)}>
          <IconPencil data-icon="inline-start" />
          Edit
        </Button>
      ) : null}
      <Button type="button" size="sm" variant="ghost" onClick={() => void annotation.selection.delete()}>
        <IconTrash data-icon="inline-start" />
        Delete
      </Button>
    </div>
  )
}

/** iPhones zoom the whole page into any field with smaller print than this, so it is drawn at this size and scaled down. */
const FIELD_SIZE = 16

function focusAtEnd(field: HTMLTextAreaElement | null) {
  field?.focus({ preventScroll: true })
  field?.setSelectionRange(field.value.length, field.value.length)
}

/** The field typed in, exactly where the text will be. */
function TypingBox({ typing, onWrite, onDone, onCancel, surface }: { typing: Typing; onWrite: (text: string) => void; onDone: () => Promise<void>; onCancel: () => void; surface: RefObject<HTMLDivElement | null> }) {
  const stage = useStage()
  const [, moved] = useState(0)
  useStageEvent((capability) => capability.onCameraChanged, () => moved((value) => value + 1))
  const from = stage.pageToViewport(typing.page, typing.start)
  const to = stage.pageToViewport(typing.page, { x: typing.start.x + 100, y: typing.start.y })
  if (!from || !to) return null
  const perPoint = Math.hypot(to.x - from.x, to.y - from.y) / 100
  const field = FIELD_SIZE / TEXT_SIZE
  const size = textSize(typing.text)
  return (
    <textarea
      ref={focusAtEnd}
      data-fill-in-ui=""
      aria-label="Text to put on the page"
      value={typing.text}
      rows={typing.text.split("\n").length}
      autoComplete="off"
      autoCapitalize="sentences"
      spellCheck={false}
      onChange={(event) => onWrite(event.target.value)}
      onBlur={() => void onDone()}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === "Escape") onCancel()
        else if (event.key === "Enter" && !event.shiftKey) void onDone()
        else return
        event.preventDefault()
        surface.current?.focus({ preventScroll: true })
      }}
      className="absolute origin-top-left resize-none overflow-hidden border-0 bg-white p-0 text-black outline-2 outline-offset-2 outline-primary"
      style={{
        left: from.x,
        top: from.y - TEXT_ANCHOR * perPoint,
        // A little more than the text, for the caret.
        width: (size.width + 6) * field,
        height: size.height * field,
        fontFamily: "Helvetica, Arial, 'Liberation Sans', sans-serif",
        fontSize: FIELD_SIZE,
        lineHeight: `${TEXT_LINE * field}px`,
        letterSpacing: "normal",
        whiteSpace: "pre",
        transform: `scale(${perPoint / field})`,
      }}
    />
  )
}

function storage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

let tick: string | null = null
/** A tick, drawn once and large, so it prints sharp. */
function tickPicture() {
  if (tick) return tick
  const canvas = document.createElement("canvas")
  canvas.width = 144
  canvas.height = 120
  const context = canvas.getContext("2d")!
  context.lineWidth = 18
  context.lineCap = "round"
  context.lineJoin = "round"
  context.strokeStyle = "#000000"
  context.beginPath()
  context.moveTo(14, 66)
  context.lineTo(52, 104)
  context.lineTo(130, 14)
  context.stroke()
  return (tick = canvas.toDataURL("image/png"))
}
