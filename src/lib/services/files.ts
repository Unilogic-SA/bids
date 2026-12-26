/** Files in a service space. The limits match the storage bucket (20261213090000_service_space.sql). */
export const SERVICE_FILES_BUCKET = "service-files"
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_FILES_PER_MESSAGE = 5

/** Every kind of file OpenBids takes. A bid's own files (src/lib/workspace/files.ts) build on it. */
export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
/** For the file picker. */
export const FILE_ACCEPT = Object.keys(FILE_TYPES).map((extension) => `.${extension}`).join(",")
export const FILE_TYPES_TEXT = "PDF, Word, Excel, photos or text, up to 10 MB each"

export const extensionOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] ?? ""
/** The type comes from the file's name, so what is stored and how it opens always agree. */
export const fileType = (name: string): string | null => FILE_TYPES[extensionOf(name)] ?? null

/** Why a file can't be sent, or null when it can. */
export function fileProblem(file: { name: string; size: number }) {
  if (!fileType(file.name)) return `${file.name} can’t be sent. Use ${FILE_TYPES_TEXT}.`
  if (file.size > MAX_FILE_BYTES) return `${file.name} is larger than 10 MB.`
  if (file.size === 0) return `${file.name} is empty.`
  return null
}

/** Where a file goes: the request's folder, under a random name. */
export function newFilePath(requestId: string, name: string, id: string = crypto.randomUUID()) {
  const extension = extensionOf(name)
  return `${requestId}/${id}.${extension === "jpeg" ? "jpg" : extension}`
}

export function fileSizeText(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
