import { toast } from "sonner"
import { saveFile } from "@/lib/quotes/download"

/** Downloads a filled-in copy from a bid, locked: what was filled in becomes part of the page. */
export async function downloadLocked(href: string, name: string) {
  const id = toast.loading("Preparing the PDF…")
  try {
    const response = await fetch(href)
    if (!response.ok) throw new Error("File unavailable")
    const bytes = new Uint8Array(await response.arrayBuffer())
    // Only the browser reads PDFs; the check keeps the engine out of the Worker.
    const engine = typeof window === "undefined" ? null : await import("./engine")
    saveFile(new Blob([new Uint8Array(await engine!.lockPdf(bytes))], { type: "application/pdf" }), name)
    toast.dismiss(id)
  } catch {
    toast.error("The PDF could not be downloaded. Try again.", { id })
  }
}
