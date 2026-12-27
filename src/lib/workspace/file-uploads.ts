import { bidFileProblem, cleanFileName, type BidFile } from "./files"
import type { BidFileTicket } from "./file-actions"
import type { BidFileResult } from "./file-rows"

/** A file on its way to a bid. */
export type FileUpload = {
  id: string
  name: string
  size: number
  /** 0 to 1. */
  progress: number
  /** Why it didn't get there. Null while it waits or uploads. */
  problem: string | null
}
export type FileUploadApi = {
  request: (file: { id: string; name: string; size: number }) => Promise<BidFileTicket>
  /** Sends the file to storage. False when it didn't arrive. */
  put: (url: string, type: string, file: File, onProgress: (progress: number) => void, signal: AbortSignal) => Promise<boolean>
  add: (id: string, name: string) => Promise<BidFileResult>
}
type Watcher = { added: (file: BidFile) => void }
type Item = FileUpload & {
  file: File
  /** It can go again as it is; a wrong type or size can't. */
  retryable: boolean
  /** Already in storage, so trying again only has to put it on the bid. */
  stored: boolean
  controller: AbortController
}

const FAILED = "Didn’t upload. Try again."
let active = 0
const warn = (event: BeforeUnloadEvent) => event.preventDefault()
/** Leaving the site would stop an upload, so the browser asks first. */
function busy(change: 1 | -1) {
  active += change
  if (typeof window === "undefined") return
  if (active === 1 && change === 1) window.addEventListener("beforeunload", warn)
  if (active === 0) window.removeEventListener("beforeunload", warn)
}

/** The same for work outside this list. Returns how to let go. */
export function holdPage() {
  busy(1)
  return () => busy(-1)
}

/**
 * Uploads to one bid, one at a time. It outlives the bid panel, so closing the
 * bid doesn't stop an upload; `away` hears how it ended when nobody is watching.
 */
export class BidFileUploads {
  private items: Item[] = []
  private running = false
  private watcher: Watcher | null = null
  private listeners = new Set<() => void>()
  private snapshot: FileUpload[] = []
  constructor(
    private api: FileUploadApi,
    private away: (name: string, problem: string | null) => void,
    private makeId: () => string = () => crypto.randomUUID()
  ) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  getSnapshot = () => this.snapshot
  /** The open bid hears about each added file. Returns how to stop. */
  watch(watcher: Watcher) {
    this.watcher = watcher
    return () => {
      if (this.watcher === watcher) this.watcher = null
    }
  }
  add(files: { file: File; name: string }[]) {
    const added = files.map(({ file, name }) => {
      const problem = bidFileProblem({ name, size: file.size })
      return { id: this.makeId(), name: cleanFileName(name) || name, size: file.size, progress: 0, problem, file, retryable: !problem, stored: false, controller: new AbortController() }
    })
    this.items = [...this.items, ...added]
    this.emit()
    void this.run()
  }
  canRetry = (id: string) => this.items.some((item) => item.id === id && item.problem !== null && item.retryable)
  retry(id: string) {
    this.items = this.items.map((item) =>
      item.id === id && item.problem && item.retryable
        ? // A new id, unless it is stored: the first try may have arrived without us hearing.
          { ...item, id: item.stored ? item.id : this.makeId(), progress: 0, problem: null, controller: new AbortController() }
        : item
    )
    this.emit()
    void this.run()
  }
  /** Stops an upload, or puts a failed one away. */
  dismiss(id: string) {
    this.items.find((item) => item.id === id)?.controller.abort()
    this.items = this.items.filter((item) => item.id !== id)
    this.emit()
  }
  private change(id: string, change: Partial<Item>) {
    this.items = this.items.map((item) => (item.id === id ? { ...item, ...change } : item))
    this.emit()
  }
  private async run() {
    if (this.running) return
    this.running = true
    busy(1)
    try {
      for (let next = this.next(); next; next = this.next()) await this.upload(next)
    } finally {
      this.running = false
      busy(-1)
    }
  }
  private next() {
    return this.items.find((item) => !item.problem)
  }
  private async upload(item: Item) {
    const { id, name, file, controller } = item
    let problem: string | null = null
    let added: BidFile | null = null
    try {
      let stored = item.stored
      if (!stored) {
        const ticket = await this.api.request({ id, name, size: file.size })
        if (controller.signal.aborted) return
        if (!ticket.ok) problem = ticket.message
        else {
          stored = await this.api.put(ticket.url, ticket.type, file, (progress) => this.change(id, { progress }), controller.signal)
          if (controller.signal.aborted) return
          if (stored) this.change(id, { stored, progress: 1 })
          else problem = FAILED
        }
      }
      if (stored) {
        const result = await this.api.add(id, name)
        if (result.ok) added = result.file
        else problem = result.message
      }
    } catch {
      if (controller.signal.aborted) return
      problem = FAILED
    }
    if (added) {
      // Even if it was dismissed in the last moment: it is on the bid now.
      this.items = this.items.filter((entry) => entry.id !== id)
      this.emit()
      if (this.watcher) this.watcher.added(added)
      else this.away(name, null)
    } else if (!controller.signal.aborted) {
      this.change(id, { problem: problem ?? FAILED, progress: 0 })
      if (!this.watcher) this.away(name, problem ?? FAILED)
    }
  }
  private emit() {
    this.snapshot = this.items.map(({ id, name, size, progress, problem }) => ({ id, name, size, progress, problem }))
    for (const listener of this.listeners) listener()
  }
}

/** Sends a file with XMLHttpRequest, because fetch can't say how much has gone. */
export const putFile: FileUploadApi["put"] = (url, type, file, onProgress, signal) =>
  new Promise((resolve) => {
    const request = new XMLHttpRequest()
    const stop = () => request.abort()
    const finish = (arrived: boolean) => {
      signal.removeEventListener("abort", stop)
      resolve(arrived)
    }
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total)
    }
    request.onload = () => finish(request.status >= 200 && request.status < 300)
    request.onerror = request.onabort = () => finish(false)
    request.open("PUT", url)
    request.setRequestHeader("content-type", type)
    signal.addEventListener("abort", stop, { once: true })
    request.send(file)
  })

const bids = new Map<string, BidFileUploads>()
/** The uploads of one bid, the same ones each time it is opened. */
export function bidFileUploads(companyId: string, bidId: string, create: () => BidFileUploads) {
  const key = `${companyId}/${bidId}`
  const uploads = bids.get(key) ?? create()
  bids.set(key, uploads)
  return uploads
}
