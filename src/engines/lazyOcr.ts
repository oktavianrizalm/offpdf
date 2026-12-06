import { createWorker } from 'tesseract.js'
import { getPdfDocument } from './pdfjs'

export interface OcrResult {
  fullText: string
  pages: { page: number; text: string }[]
}

/**
 * Lazy-loaded OCR PDF engine using Tesseract.js (WASM).
 * Downloaded on-demand when the user opens OCR PDF, and cached by Service Worker for offline reuse.
 */
export async function ocrPdf(
  bytes: Uint8Array,
  lang: 'eng' | 'ind' | 'eng+ind',
  onProgress?: (pct: number, status: string) => void
): Promise<OcrResult> {
  onProgress?.(5, 'Memuat engine OCR (Tesseract WASM)...')
  const worker = await createWorker(lang)
  const doc = await getPdfDocument(bytes)
  const total = doc.numPages
  const pages: { page: number; text: string }[] = []

  try {
    for (let i = 1; i <= total; i++) {
      onProgress?.(Math.round(((i - 1) / total) * 90) + 5, `Memindai halaman ${i} dari ${total}...`)
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 2.0 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext('2d')!
      await page.render({ canvasContext: ctx, viewport, canvas }).promise

      const {
        data: { text },
      } = await worker.recognize(canvas)
      pages.push({ page: i, text: text.trim() })
    }
    onProgress?.(100, 'Selesai!')
  } finally {
    await worker.terminate()
    await doc.cleanup()
  }

  const fullText = pages.map((p) => `--- Halaman ${p.page} ---\n${p.text}`).join('\n\n')
  return { fullText, pages }
}
