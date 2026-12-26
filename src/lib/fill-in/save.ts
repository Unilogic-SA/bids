import type { FilledCopyResult } from "@/lib/workspace/file-actions"
import type { FileUploadApi } from "@/lib/workspace/file-uploads"

export type FilledCopyApi = Pick<FileUploadApi, "request" | "put"> & { add: (id: string, name: string) => Promise<FilledCopyResult> }

/** Long enough for a scanned pack on a slow line. */
const UPLOAD_MS = 180_000

/** Sends a filled-in copy to its bid. Never throws. */
export async function saveFilledCopy(bytes: Uint8Array, name: string, api: FilledCopyApi, id: string = crypto.randomUUID()): Promise<FilledCopyResult> {
  const failed = (message: string): FilledCopyResult => ({ ok: false, message })
  try {
    const file = new File([new Uint8Array(bytes)], name, { type: "application/pdf" })
    const ticket = await api.request({ id, name, size: file.size })
    if (!ticket.ok) return ticket
    if (!(await api.put(ticket.url, ticket.type, file, () => {}, AbortSignal.timeout(UPLOAD_MS)))) return failed("Your copy could not be saved. Check your connection and try again.")
    // Once more if the answer got lost: the same id adds nothing twice.
    return await api.add(id, name).catch(() => api.add(id, name))
  } catch {
    return failed("Your copy could not be saved. Check your connection and try again.")
  }
}
