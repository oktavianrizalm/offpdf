import { PDFDocument, PDFName, PDFRawStream, StandardFonts, rgb } from '@cantoo/pdf-lib'
import { zipSync } from 'fflate'
import { getPdfDocument } from './pdfjs'

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16)
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255)
}

export interface PdfMetadata {
  title: string
  author: string
  subject: string
  keywords: string
  creator: string
  producer: string
}

export async function readPdfMetadata(bytes: Uint8Array): Promise<PdfMetadata> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
  }
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: PdfMetadata
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  doc.setTitle(meta.title)
  doc.setAuthor(meta.author)
  doc.setSubject(meta.subject)
  doc.setKeywords(
    meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  )
  doc.setCreator(meta.creator)
  doc.setProducer(meta.producer)
  return doc.save({ useObjectStreams: true })
}

export async function extractPdfImages(
  bytes: Uint8Array,
  baseName = 'document'
): Promise<{ name: string; bytes: Uint8Array; mime: string; count: number }> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const entries: Record<string, Uint8Array> = {}
  let count = 0

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const subtype = obj.dict.get(PDFName.of('Subtype'))
      const filter = obj.dict.get(PDFName.of('Filter'))
      if (subtype === PDFName.of('Image') && filter === PDFName.of('DCTDecode')) {
        count++
        entries[`${baseName}_img_${String(count).padStart(3, '0')}.jpg`] = obj.contents
      }
    }
  }

  if (count === 0) {
    throw new Error('Tidak ditemukan gambar JPEG tertanam di dalam PDF ini.')
  }
  return {
    name: `${baseName}_images.zip`,
    bytes: zipSync(entries),
    mime: 'application/zip',
    count,
  }
}

interface PdfTextItem {
  str: string
  transform: number[]
}

async function extractLinesPerPage(bytes: Uint8Array): Promise<string[][]> {
  const doc = await getPdfDocument(bytes)
  const pages: string[][] = []

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const items = (content.items as unknown as PdfTextItem[]).filter((it) => typeof it.str === 'string')

    const lineMap = new Map<number, { x: number; str: string }[]>()
    for (const it of items) {
      if (!it.str.trim()) continue
      const x = it.transform[4]
      const y = Math.round(it.transform[5] / 4) * 4
      if (!lineMap.has(y)) lineMap.set(y, [])
      lineMap.get(y)!.push({ x, str: it.str })
    }

    const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a)
    const lines = sortedYs.map((y) =>
      lineMap
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str)
        .join(' ')
        .trim()
    )
    pages.push(lines)
  }

  await doc.cleanup()
  return pages
}

export async function pdfToMarkdown(bytes: Uint8Array): Promise<string> {
  const pages = await extractLinesPerPage(bytes)
  return pages
    .map((lines, idx) => `## Halaman ${idx + 1}\n\n${lines.join('\n')}`)
    .join('\n\n---\n\n')
}

export interface CompareDiffLine {
  type: 'same' | 'added' | 'removed'
  text: string
}

export async function comparePdfs(
  bytesA: Uint8Array,
  bytesB: Uint8Array
): Promise<{ diffs: CompareDiffLine[]; addedCount: number; removedCount: number }> {
  const pagesA = await extractLinesPerPage(bytesA)
  const pagesB = await extractLinesPerPage(bytesB)
  const linesA = pagesA.flat()
  const linesB = pagesB.flat()

  const setA = new Set(linesA)
  const setB = new Set(linesB)
  const diffs: CompareDiffLine[] = []
  let addedCount = 0
  let removedCount = 0

  for (const line of linesA) {
    if (!setB.has(line)) {
      diffs.push({ type: 'removed', text: line })
      removedCount++
    } else {
      diffs.push({ type: 'same', text: line })
    }
  }
  for (const line of linesB) {
    if (!setA.has(line)) {
      diffs.push({ type: 'added', text: line })
      addedCount++
    }
  }

  return { diffs, addedCount, removedCount }
}

export async function nUpPdf(bytes: Uint8Array, perSheet: 2 | 4): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const out = await PDFDocument.create()
  const total = src.getPageCount()

  // A4 Landscape for 2-up, A4 Portrait for 4-up
  const sheetW = perSheet === 2 ? 841.89 : 595.28
  const sheetH = perSheet === 2 ? 595.28 : 841.89
  const cols = 2
  const rows = perSheet === 2 ? 1 : 2
  const pad = 16
  const cellW = (sheetW - pad * (cols + 1)) / cols
  const cellH = (sheetH - pad * (rows + 1)) / rows

  for (let i = 0; i < total; i += perSheet) {
    const sheet = out.addPage([sheetW, sheetH])
    const batch = Array.from({ length: Math.min(perSheet, total - i) }, (_, k) => i + k)
    const embeddedPages = await out.embedPages(batch.map((idx) => src.getPage(idx)))

    embeddedPages.forEach((ep, k) => {
      const col = k % cols
      const row = Math.floor(k / cols)
      const scale = Math.min(cellW / ep.width, cellH / ep.height)
      const dw = ep.width * scale
      const dh = ep.height * scale
      const x = pad + col * (cellW + pad) + (cellW - dw) / 2
      const y = sheetH - pad - (row + 1) * cellH - row * pad + (cellH - dh) / 2
      sheet.drawPage(ep, { x, y, width: dw, height: dh })
    })
  }

  return out.save({ useObjectStreams: true })
}

export async function addHeaderFooter(
  bytes: Uint8Array,
  options: { header: string; footer: string; fontSize: number; align: 'left' | 'center' | 'right' }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const margin = 30

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const drawLine = (text: string, y: number) => {
      if (!text.trim()) return
      const tw = font.widthOfTextAtSize(text, options.fontSize)
      let x = margin
      if (options.align === 'center') x = (width - tw) / 2
      if (options.align === 'right') x = width - tw - margin
      page.drawText(text, { x, y, size: options.fontSize, font, color: rgb(0.25, 0.25, 0.25) })
    }
    drawLine(options.header, height - margin - options.fontSize)
    drawLine(options.footer, margin)
  }

  return doc.save({ useObjectStreams: true })
}

export async function annotatePdfText(
  bytes: Uint8Array,
  options: { pageIndex: number; text: string; xPct: number; yPct: number; fontSize: number; color: string }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.HelveticaBold)
  const page = doc.getPage(Math.min(Math.max(0, options.pageIndex), doc.getPageCount() - 1))
  const { width, height } = page.getSize()
  const x = (options.xPct / 100) * width
  const y = height - (options.yPct / 100) * height

  page.drawText(options.text, {
    x,
    y,
    size: options.fontSize,
    font,
    color: hexToRgb(options.color),
  })
  return doc.save({ useObjectStreams: true })
}

export async function markdownOrHtmlToPdf(input: string): Promise<Uint8Array> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 48
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const maxWidth = pageWidth - margin * 2

  // Strip basic HTML tags if HTML is pasted, preserving line breaks
  const cleaned = input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')

  let y = margin
  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trimEnd()
    if (!line.trim()) {
      y += 10
      if (y > pageHeight - margin) {
        doc.addPage()
        y = margin
      }
      continue
    }

    if (line.startsWith('# ')) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(18)
      const wrapped = doc.splitTextToSize(line.slice(2), maxWidth) as string[]
      for (const w of wrapped) {
        if (y > pageHeight - margin) {
          doc.addPage()
          y = margin
        }
        doc.text(w, margin, y)
        y += 24
      }
    } else if (line.startsWith('## ')) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      const wrapped = doc.splitTextToSize(line.slice(3), maxWidth) as string[]
      for (const w of wrapped) {
        if (y > pageHeight - margin) {
          doc.addPage()
          y = margin
        }
        doc.text(w, margin, y)
        y += 20
      }
    } else {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(11)
      const text = line.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`(.*?)`/g, '$1')
      const wrapped = doc.splitTextToSize(text, maxWidth) as string[]
      for (const w of wrapped) {
        if (y > pageHeight - margin) {
          doc.addPage()
          y = margin
        }
        doc.text(w, margin, y)
        y += 16
      }
    }
  }

  return new Uint8Array(doc.output('arraybuffer'))
}

export async function resizePdf(
  bytes: Uint8Array,
  options: { targetSize: 'a4' | 'letter' | 'legal'; orientation: 'portrait' | 'landscape' }
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const out = await PDFDocument.create()
  const baseSizes = {
    a4: [595.28, 841.89],
    letter: [612, 792],
    legal: [612, 1008],
  }
  const [bw, bh] = baseSizes[options.targetSize]
  const [tw, th] = options.orientation === 'landscape' ? [bh, bw] : [bw, bh]

  const embeddedPages = await out.embedPages(src.getPages())
  for (const ep of embeddedPages) {
    const page = out.addPage([tw, th])
    const scale = Math.min(tw / ep.width, th / ep.height)
    const dw = ep.width * scale
    const dh = ep.height * scale
    page.drawPage(ep, {
      x: (tw - dw) / 2,
      y: (th - dh) / 2,
      width: dw,
      height: dh,
    })
  }
  return out.save({ useObjectStreams: true })
}

export async function addPdfMargins(
  bytes: Uint8Array,
  margins: { top: number; right: number; bottom: number; left: number }
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const out = await PDFDocument.create()
  const embeddedPages = await out.embedPages(src.getPages())

  for (const ep of embeddedPages) {
    const newW = ep.width + margins.left + margins.right
    const newH = ep.height + margins.top + margins.bottom
    const page = out.addPage([newW, newH])
    page.drawPage(ep, {
      x: margins.left,
      y: margins.bottom,
      width: ep.width,
      height: ep.height,
    })
  }
  return out.save({ useObjectStreams: true })
}
