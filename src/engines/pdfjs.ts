import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

export async function getPdfDocument(bytes: Uint8Array, password?: string) {
  const data = new Uint8Array(bytes.byteLength)
  data.set(bytes)
  const loadingTask = pdfjsLib.getDocument({ data, password })
  return loadingTask.promise
}

export async function getPdfPageCount(bytes: Uint8Array, password?: string): Promise<number> {
  const doc = await getPdfDocument(bytes, password)
  const count = doc.numPages
  await doc.cleanup()
  return count
}

export async function renderPdfPageToCanvas(
  bytes: Uint8Array,
  pageIndex: number,
  scale = 1.5,
  password?: string
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const doc = await getPdfDocument(bytes, password)
  const page = await doc.getPage(pageIndex + 1)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  const ctx = canvas.getContext('2d')!
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  await doc.cleanup()
  return { canvas, width: canvas.width, height: canvas.height }
}

export async function renderPdfThumbnails(
  bytes: Uint8Array,
  scale = 0.35,
  maxPages = 60
): Promise<string[]> {
  const doc = await getPdfDocument(bytes)
  const total = Math.min(doc.numPages, maxPages)
  const thumbs: string[] = []
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d')!
    await page.render({ canvasContext: ctx, viewport, canvas }).promise
    thumbs.push(canvas.toDataURL('image/jpeg', 0.7))
  }
  await doc.cleanup()
  return thumbs
}
