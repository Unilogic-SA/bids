import { localEngine } from "@embedpdf/engine"

/**
 * EmbedPDF's engine (PDFium in a Web Worker): PDFs are read and written on the
 * person's own device, never on our server. It starts with the first file opened.
 */
export const pdfEngine = localEngine({ defaultFallbackFonts: false })

/** A copy for sending: what was filled in becomes part of the page, so it can't be moved or cleared. */
export async function lockPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const file = await pdfEngine.open({ kind: "bytes", bytes: bytes.slice() })
  try {
    const { pages } = await file.pages.list()
    await file.pages.flatten(pages.map((page) => page.ref))
    return await file.download()
  } finally {
    await file.close().catch(() => {})
  }
}
