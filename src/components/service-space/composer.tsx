"use client"

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"
import { IconArrowUp, IconPaperclip } from "@tabler/icons-react"

import { AttachmentGroup } from "@/components/ui/attachment"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group"
import { FILE_ACCEPT, fileProblem, fileType, MAX_FILES_PER_MESSAGE } from "@/lib/services/files"
import { cn } from "@/lib/utils"
import { EmojiButton } from "./emoji-button"
import { DraftFileCard, type DraftFile } from "./files"
import type { OutgoingFile, SpaceTransport } from "./use-service-thread"

const MAX_LENGTH = 4000
const TOO_LONG = "That was too long for one message, so the end was left out. Send it in parts, or attach it as a file."
const UPLOAD_FAILED = "Didn't upload. Remove it and try again."

/** What was typed, kept for this tab so leaving the page doesn't lose it. */
const draftKey = (requestId: string) => `openbids:service-message:${requestId}`
function readDraft(requestId: string) {
  try {
    return sessionStorage.getItem(draftKey(requestId))?.slice(0, MAX_LENGTH) ?? ""
  } catch {
    return ""
  }
}
function keepDraft(requestId: string, text: string) {
  try {
    if (text) sessionStorage.setItem(draftKey(requestId), text)
    else sessionStorage.removeItem(draftKey(requestId))
  } catch {
    /* The draft just won't survive leaving the page. */
  }
}

export type ComposerHandle = { addFiles: (files: File[]) => void; insert: (text: string) => void }

/**
 * Where a message is written. Files upload as soon as they are chosen, straight
 * to storage. Enter sends with a keyboard; on touch screens it adds a line.
 */
export function Composer({
  transport,
  onSend,
  placeholder,
  autoFocus = false,
  ref,
}: {
  transport: Pick<SpaceTransport, "requestId" | "upload">
  /** Ready to type as soon as the conversation opens, where there's a keyboard. */
  autoFocus?: boolean
  onSend: (body: string, files: OutgoingFile[]) => void
  placeholder: string
  ref?: Ref<ComposerHandle>
}) {
  const { requestId, upload } = transport
  const [body, setBody] = useState("")
  const [files, setFiles] = useState<DraftFile[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const uploads = useRef(new Map<string, AbortController>())

  useEffect(() => {
    const running = uploads.current
    // Read after mounting, because the server can't know it.
    const frame = requestAnimationFrame(() => setBody((text) => text || readDraft(requestId)))
    return () => {
      cancelAnimationFrame(frame)
      running.forEach((controller) => controller.abort())
      running.clear()
    }
  }, [requestId])

  useEffect(() => {
    if (!autoFocus || document.activeElement !== document.body || !window.matchMedia("(pointer: fine)").matches) return
    textarea.current?.focus({ preventScroll: true })
  }, [autoFocus])

  // Browsers without `field-sizing` get the same growing field from script.
  useEffect(() => {
    const field = textarea.current
    if (!field || CSS.supports("field-sizing", "content")) return
    field.style.height = "auto"
    field.style.height = `${field.scrollHeight}px`
  }, [body])

  const addFiles = useCallback(
    (picked: File[]) => {
      if (!picked.length) return
      const room = MAX_FILES_PER_MESSAGE - files.filter((file) => !file.problem).length
      setNotice(picked.length > room ? `Send up to ${MAX_FILES_PER_MESSAGE} files in one message.` : null)
      for (const file of picked.slice(0, Math.max(room, 0))) {
        // Photos pasted or taken in the browser can arrive without an extension.
        const name = fileType(file.name) || !file.type.startsWith("image/") ? file.name : `${file.name || "photo"}.${file.type.split("/")[1]}`
        const key = crypto.randomUUID()
        const problem = fileProblem({ name, size: file.size })
        setFiles((items) => [...items, { key, name, mime: fileType(name) ?? file.type, size: file.size, path: null, problem }])
        if (problem) continue
        const controller = new AbortController()
        uploads.current.set(key, controller)
        const settle = (change: Partial<DraftFile>) => {
          uploads.current.delete(key)
          if (!controller.signal.aborted) setFiles((items) => items.map((item) => (item.key === key ? { ...item, ...change } : item)))
        }
        void (async () => {
          const ticket = await upload({ name, size: file.size })
          if (controller.signal.aborted) return
          if (!ticket.ok) return settle({ problem: ticket.message })
          const stored = await fetch(ticket.url, { method: "PUT", body: file, headers: { "content-type": ticket.type }, signal: controller.signal })
          settle(stored.ok ? { path: ticket.path, mime: ticket.type } : { problem: UPLOAD_FAILED })
        })().catch(() => settle({ problem: UPLOAD_FAILED }))
      }
    },
    [files, upload]
  )

  /** Adds to whatever is already written, with the cursor after it. */
  const insert = useCallback(
    (text: string) => {
      const field = textarea.current
      const before = field?.value.trimEnd() ?? ""
      const next = (before ? `${before}\n\n${text}` : text).slice(0, MAX_LENGTH)
      setBody(next)
      keepDraft(requestId, next)
      requestAnimationFrame(() => {
        field?.focus({ preventScroll: true })
        field?.setSelectionRange(next.length, next.length)
      })
    },
    [requestId]
  )

  useImperativeHandle(ref, () => ({ addFiles, insert }), [addFiles, insert])

  /** Goes where the cursor was, replacing anything selected. */
  function addAtCursor(text: string) {
    const field = textarea.current
    if (!field) return
    const start = field.selectionStart ?? field.value.length
    const end = field.selectionEnd ?? start
    const next = field.value.slice(0, start) + text + field.value.slice(end)
    if (next.length > MAX_LENGTH) return setNotice(TOO_LONG)
    setBody(next)
    keepDraft(requestId, next)
    requestAnimationFrame(() => {
      field.focus({ preventScroll: true })
      field.setSelectionRange(start + text.length, start + text.length)
    })
  }

  const uploading = files.some((file) => !file.path && !file.problem)
  const ready = files.filter((file) => file.path)
  const canSend = !uploading && (body.trim().length > 0 || ready.length > 0)

  function send() {
    if (!canSend) return
    onSend(body, ready.map((file) => ({ path: file.path!, name: file.name, mime: file.mime, size: file.size })))
    setBody("")
    keepDraft(requestId, "")
    setFiles([])
    setNotice(null)
    // Keeps the phone's keyboard open for the next message.
    textarea.current?.focus({ preventScroll: true })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
      className="flex flex-col gap-2"
    >
      {files.length ? (
        <AttachmentGroup aria-label="Files to send">
          {files.map((file) => (
            <DraftFileCard
              key={file.key}
              file={file}
              onRemove={() => {
                uploads.current.get(file.key)?.abort()
                uploads.current.delete(file.key)
                setFiles((items) => items.filter((item) => item.key !== file.key))
                setNotice(null)
              }}
            />
          ))}
        </AttachmentGroup>
      ) : null}
      {notice ? (
        <p role="alert" className="px-1 text-xs text-muted-foreground">
          {notice}
        </p>
      ) : null}
      <InputGroup className="h-auto items-end rounded-2xl bg-card">
        <InputGroupAddon align="inline-start" className="self-end py-1 pl-1 has-[>button]:ml-0">
          <InputGroupButton size="icon-sm" aria-label="Attach files" onClick={() => picker.current?.click()} className="size-9 rounded-xl">
            <IconPaperclip />
          </InputGroupButton>
          <EmojiButton onPick={addAtCursor} />
        </InputGroupAddon>
        <InputGroupTextarea
          ref={textarea}
          rows={1}
          value={body}
          maxLength={MAX_LENGTH}
          aria-label="Message"
          placeholder={placeholder}
          enterKeyHint="enter"
          className="max-h-40 min-h-11 overflow-y-auto px-1 py-3 leading-5 short:max-h-20"
          onChange={(event) => {
            setBody(event.target.value)
            if (event.target.value.length < MAX_LENGTH) setNotice(null)
            keepDraft(requestId, event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            if (window.matchMedia("(pointer: coarse)").matches && !event.metaKey && !event.ctrlKey) return
            event.preventDefault()
            send()
          }}
          onPaste={(event) => {
            const { clipboardData: copied, currentTarget: field } = event
            const pasted = Array.from(copied.files)
            const text = copied.getData("text/plain").replace(/\r\n/g, "\n")
            // Excel and Word also copy a picture of the text. The text is what was meant.
            if (!pasted.length || (text && copied.getData("text/html"))) {
              if (field.value.length - (field.selectionEnd - field.selectionStart) + text.length > MAX_LENGTH) setNotice(TOO_LONG)
              return
            }
            event.preventDefault()
            addFiles(pasted)
          }}
        />
        <InputGroupAddon align="inline-end" className="self-end py-1 pr-1 has-[>button]:mr-0">
          <InputGroupButton
            type="submit"
            size="icon-sm"
            variant={canSend ? "default" : "secondary"}
            disabled={!canSend}
            aria-label={uploading ? "Send, once the files have uploaded" : "Send message"}
            // Pressing Send must not take focus from the field, which would close the keyboard.
            onPointerDown={(event) => event.preventDefault()}
            className={cn("size-9 rounded-xl")}
          >
            <IconArrowUp className="size-5" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <input
        ref={picker}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          addFiles(Array.from(event.target.files ?? []))
          event.target.value = ""
        }}
      />
    </form>
  )
}
