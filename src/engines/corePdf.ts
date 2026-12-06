import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib'
import { zipSync } from 'fflate'
import { getPdfDocument } from './pdfjs'

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16)
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255)
}

export function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const result = new Set<number>()
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean)
  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map((n) => parseInt(n.trim(), 10))
      if (!isNaN(a) && !isNaN(b)) {
        const start = Math.max(1, Math.min(a, b))
        const end = Math.min(totalPages, Math.max(a, b))
        for (let i = start; i <= end; i++) result.add(i - 1)
      }
    } else {
      const n = parseInt(part, 10)
      if (!isNaN(n) && n >= 1 && n <= totalPages) result.add(n - 1)
    }
  }
  return Array.from(result).sort((a, b) => a - b)
}

export async function mergePdfs(files: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create()
  for (const bytes of files) {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
    const copied = await merged.copyPages(src, src.getPageIndices())
    copied.forEach((p) => merged.addPage(p))
  }
  return merged.save({ useObjectStreams: true })
}

export async function splitPdf(
  bytes: Uint8Array,
  mode: 'all' | 'range',
  rangeStr = '',
  baseName = 'document'
): Promise<{ name: string; bytes: Uint8Array; mime: string }> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const total = src.getPageCount()

  if (mode === 'range') {
    const indices = parsePageRange(rangeStr, total)
    if (indices.length === 0) throw new Error('Rentang halaman tidak valid.')
    const out = await PDFDocument.create()
    const pages = await out.copyPages(src, indices)
    pages.forEach((p) => out.addPage(p))
    return {
      name: `${baseName}_split.pdf`,
      bytes: await out.save({ useObjectStreams: true }),
      mime: 'application/pdf',
    }
  }

  const zipEntries: Record<string, Uint8Array> = {}
  for (let i = 0; i < total; i++) {
    const out = await PDFDocument.create()
    const [page] = await out.copyPages(src, [i])
    out.addPage(page)
    zipEntries[`${baseName}_page_${String(i + 1).padStart(3, '0')}.pdf`] = await out.save({
      useObjectStreams: true,
    })
  }
  return {
    name: `${baseName}_pages.zip`,
    bytes: zipSync(zipEntries),
    mime: 'application/zip',
  }
}

export async function organizePdf(
  bytes: Uint8Array,
  pages: { index: number; rotation: number }[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const out = await PDFDocument.create()
  for (const item of pages) {
    const [copied] = await out.copyPages(src, [item.index])
    if (item.rotation) {
      const current = copied.getRotation().angle
      copied.setRotation(degrees((current + item.rotation) % 360))
    }
    out.addPage(copied)
  }
  return out.save({ useObjectStreams: true })
}

export async function rotatePdf(
  bytes: Uint8Array,
  angle: 90 | 180 | 270,
  rangeStr?: string
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const total = doc.getPageCount()
  const targetIndices =
    rangeStr && rangeStr.trim()
      ? parsePageRange(rangeStr, total)
      : Array.from({ length: total }, (_, i) => i)

  for (const idx of targetIndices) {
    const page = doc.getPage(idx)
    const current = page.getRotation().angle
    page.setRotation(degrees((current + angle) % 360))
  }
  return doc.save({ useObjectStreams: true })
}

export async function imagesToPdf(
  images: { bytes: Uint8Array; type: string; name: string }[],
  options: { pageSize: 'fit' | 'a4' | 'letter'; margin: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const sizes = {
    a4: [595.28, 841.89],
    letter: [612, 792],
  }

  for (const img of images) {
    const isPng = img.type.includes('png') || img.name.toLowerCase().endsWith('.png')
    const embedded = isPng ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes)
    const { width: iw, height: ih } = embedded

    if (options.pageSize === 'fit') {
      const page = doc.addPage([iw + options.margin * 2, ih + options.margin * 2])
      page.drawImage(embedded, { x: options.margin, y: options.margin, width: iw, height: ih })
    } else {
      const [pw, ph] = sizes[options.pageSize]
      const page = doc.addPage([pw, ph])
      const maxW = pw - options.margin * 2
      const maxH = ph - options.margin * 2
      const scale = Math.min(maxW / iw, maxH / ih, 1)
      const dw = iw * scale
      const dh = ih * scale
      page.drawImage(embedded, {
        x: (pw - dw) / 2,
        y: (ph - dh) / 2,
        width: dw,
        height: dh,
      })
    }
  }
  return doc.save({ useObjectStreams: true })
}

export async function pdfToImages(
  bytes: Uint8Array,
  options: { format: 'image/jpeg' | 'image/png'; quality: number; scale: number },
  baseName = 'document',
  onProgress?: (pct: number) => void
): Promise<{ name: string; bytes: Uint8Array; mime: string }> {
  const doc = await getPdfDocument(bytes)
  const total = doc.numPages
  const ext = options.format === 'image/png' ? 'png' : 'jpg'
  const entries: Record<string, Uint8Array> = {}
  let singleBytes: Uint8Array | null = null

  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale: options.scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d')!
    await page.render({ canvasContext: ctx, viewport, canvas }).promise
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), options.format, options.quality)
    )
    const arr = new Uint8Array(await blob.arrayBuffer())
    if (total === 1) {
      singleBytes = arr
    } else {
      entries[`${baseName}_page_${String(i).padStart(3, '0')}.${ext}`] = arr
    }
    onProgress?.(Math.round((i / total) * 100))
  }
  await doc.cleanup()

  if (total === 1 && singleBytes) {
    return { name: `${baseName}_page_1.${ext}`, bytes: singleBytes, mime: options.format }
  }
  return { name: `${baseName}_images.zip`, bytes: zipSync(entries), mime: 'application/zip' }
}

export async function addPageNumbers(
  bytes: Uint8Array,
  options: {
    position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right'
    startFrom: number
    fontSize: number
    format: 'n' | 'n-of-total'
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const pages = doc.getPages()
  const total = pages.length

  pages.forEach((page, idx) => {
    const { width, height } = page.getSize()
    const num = idx + options.startFrom
    const text = options.format === 'n-of-total' ? `${num} / ${total + options.startFrom - 1}` : `${num}`
    const tw = font.widthOfTextAtSize(text, options.fontSize)
    const margin = 28

    let x = (width - tw) / 2
    if (options.position.endsWith('left')) x = margin
    if (options.position.endsWith('right')) x = width - tw - margin
    const y = options.position.startsWith('top') ? height - margin - options.fontSize : margin

    page.drawText(text, { x, y, size: options.fontSize, font, color: rgb(0.2, 0.2, 0.2) })
  })

  return doc.save({ useObjectStreams: true })
}

export async function addWatermark(
  bytes: Uint8Array,
  options: { text: string; opacity: number; fontSize: number; rotation: number; color: string }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.HelveticaBold)
  const color = hexToRgb(options.color)

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const tw = font.widthOfTextAtSize(options.text, options.fontSize)
    page.drawText(options.text, {
      x: width / 2 - tw / 2.6,
      y: height / 2,
      size: options.fontSize,
      font,
      color,
      opacity: options.opacity,
      rotate: degrees(options.rotation),
    })
  }
  return doc.save({ useObjectStreams: true })
}

export async function cropPdf(
  bytes: Uint8Array,
  margins: { top: number; right: number; bottom: number; left: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const newW = Math.max(50, width - margins.left - margins.right)
    const newH = Math.max(50, height - margins.top - margins.bottom)
    page.setCropBox(margins.left, margins.bottom, newW, newH)
  }
  return doc.save({ useObjectStreams: true })
}

export async function signPdf(
  bytes: Uint8Array,
  signaturePngDataUrl: string,
  options: { pageIndex: number; xPct: number; yPct: number; widthPct: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const res = await fetch(signaturePngDataUrl)
  const sigBytes = new Uint8Array(await res.arrayBuffer())
  const sigImg = await doc.embedPng(sigBytes)

  const page = doc.getPage(Math.min(options.pageIndex, doc.getPageCount() - 1))
  const { width, height } = page.getSize()
  const drawW = (options.widthPct / 100) * width
  const drawH = (sigImg.height / sigImg.width) * drawW
  const x = (options.xPct / 100) * width
  const y = height - (options.yPct / 100) * height - drawH

  page.drawImage(sigImg, { x, y, width: drawW, height: drawH })
  return doc.save({ useObjectStreams: true })
}

export async function protectPdf(
  bytes: Uint8Array,
  userPassword: string,
  ownerPassword?: string
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  await doc.encrypt({
    userPassword,
    ownerPassword: ownerPassword || userPassword,
    permissions: {
      printing: 'highResolution',
      modifying: false,
      copying: false,
      annotating: false,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: false,
    },
  })
  return doc.save()
}

export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { password })
  const out = await PDFDocument.create()
  const pages = await out.copyPages(doc, doc.getPageIndices())
  pages.forEach((p) => out.addPage(p))
  return out.save({ useObjectStreams: true })
}

export interface RedactBox {
  pageIndex: number
  xPct: number
  yPct: number
  wPct: number
  hPct: number
}

/**
 * Permanently redacts selected areas by rasterizing affected pages with solid black boxes,
 * ensuring underlying text/objects cannot be copied or recovered.
 */
export async function redactPdf(
  bytes: Uint8Array,
  boxes: RedactBox[],
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  const pdfJsDoc = await getPdfDocument(bytes)
  const outDoc = await PDFDocument.create()
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const total = srcDoc.getPageCount()

  for (let i = 0; i < total; i++) {
    const pageBoxes = boxes.filter((b) => b.pageIndex === i)
    if (pageBoxes.length === 0) {
      const [copied] = await outDoc.copyPages(srcDoc, [i])
      outDoc.addPage(copied)
    } else {
      const page = await pdfJsDoc.getPage(i + 1)
      const origViewport = page.getViewport({ scale: 1 })
      const renderScale = 2.0
      const viewport = page.getViewport({ scale: renderScale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext('2d')!
      await page.render({ canvasContext: ctx, viewport, canvas }).promise

      ctx.fillStyle = '#000000'
      for (const b of pageBoxes) {
        ctx.fillRect(
          (b.xPct / 100) * canvas.width,
          (b.yPct / 100) * canvas.height,
          (b.wPct / 100) * canvas.width,
          (b.hPct / 100) * canvas.height
        )
      }

      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.92)
      )
      const imgBytes = new Uint8Array(await blob.arrayBuffer())
      const embedded = await outDoc.embedJpg(imgBytes)
      const newPage = outDoc.addPage([origViewport.width, origViewport.height])
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: origViewport.width,
        height: origViewport.height,
      })
    }
    onProgress?.(Math.round(((i + 1) / total) * 100))
  }

  await pdfJsDoc.cleanup()
  return outDoc.save({ useObjectStreams: true })
}
