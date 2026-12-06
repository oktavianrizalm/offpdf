import { getPdfDocument } from './pdfjs'

interface PdfTextItem {
  str: string
  transform: number[]
}

/**
 * DOCX -> PDF (Pure JS, Lazy-Loaded)
 * Uses mammoth to extract clean text/paragraphs & jsPDF to generate paginated A4 PDF.
 */
export async function docxToPdf(
  bytes: Uint8Array,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  onProgress?.(20)
  const mammoth = await import('mammoth')
  const { jsPDF } = await import('jspdf')

  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const { value: rawText } = await mammoth.extractRawText({ arrayBuffer })
  onProgress?.(60)

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 48
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const maxWidth = pageWidth - margin * 2

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)

  const lineHeight = 16
  let y = margin

  const paragraphs = rawText.split(/\r?\n/)
  for (const para of paragraphs) {
    if (!para.trim()) {
      y += lineHeight * 0.6
      if (y > pageHeight - margin) {
        doc.addPage()
        y = margin
      }
      continue
    }
    const lines = doc.splitTextToSize(para, maxWidth) as string[]
    for (const line of lines) {
      if (y > pageHeight - margin) {
        doc.addPage()
        y = margin
      }
      doc.text(line, margin, y)
      y += lineHeight
    }
  }

  onProgress?.(100)
  return new Uint8Array(doc.output('arraybuffer'))
}

/**
 * XLSX -> PDF (Pure JS, Lazy-Loaded)
 * Uses SheetJS (xlsx) + jsPDF + jspdf-autotable to render crisp multi-sheet tables.
 */
export async function xlsxToPdf(
  bytes: Uint8Array,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  onProgress?.(20)
  const XLSX = await import('xlsx')
  const { jsPDF } = await import('jspdf')
  const autoTableMod = await import('jspdf-autotable')
  const autoTable = autoTableMod.default

  const wb = XLSX.read(bytes, { type: 'array' })
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })

  wb.SheetNames.forEach((sheetName, idx) => {
    if (idx > 0) doc.addPage()
    const sheet = wb.Sheets[sheetName]
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' })

    doc.setFontSize(13)
    doc.text(sheetName, 40, 36)

    if (rows.length > 0) {
      const head = [rows[0].map((v) => String(v ?? ''))]
      const body = rows.slice(1).map((r) => r.map((v) => String(v ?? '')))
      autoTable(doc, {
        startY: 48,
        head,
        body,
        styles: { fontSize: 8.5, cellPadding: 4 },
        headStyles: { fillColor: [229, 50, 45] },
      })
    }
    onProgress?.(20 + Math.round(((idx + 1) / wb.SheetNames.length) * 80))
  })

  return new Uint8Array(doc.output('arraybuffer'))
}

/**
 * PDF -> DOCX (Pure JS, Lazy-Loaded)
 * Extracts text lines per page via PDF.js and builds a .docx via `docx`.
 */
export async function pdfToDocx(
  bytes: Uint8Array,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  const { Document, Packer, Paragraph, TextRun, PageBreak } = await import('docx')
  const pdfDoc = await getPdfDocument(bytes)
  const total = pdfDoc.numPages
  const children: InstanceType<typeof Paragraph>[] = []

  for (let i = 1; i <= total; i++) {
    const page = await pdfDoc.getPage(i)
    const content = await page.getTextContent()
    const items = (content.items as unknown as PdfTextItem[]).filter((it) => typeof it.str === 'string')

    // Group text items into visual lines by Y coordinate
    const lineMap = new Map<number, { x: number; str: string }[]>()
    for (const it of items) {
      if (!it.str.trim()) continue
      const x = it.transform[4]
      const y = Math.round(it.transform[5] / 4) * 4
      if (!lineMap.has(y)) lineMap.set(y, [])
      lineMap.get(y)!.push({ x, str: it.str })
    }

    const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a)
    for (const y of sortedYs) {
      const row = lineMap
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str)
        .join(' ')
      children.push(
        new Paragraph({
          children: [new TextRun({ text: row, size: 22 })],
        })
      )
    }

    if (i < total) {
      children.push(new Paragraph({ children: [new PageBreak()] }))
    }
    onProgress?.(Math.round((i / total) * 85))
  }

  await pdfDoc.cleanup()
  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  onProgress?.(100)
  return new Uint8Array(await blob.arrayBuffer())
}

/**
 * PDF -> XLSX (Pure JS, Lazy-Loaded)
 * Groups PDF text by Y (rows) and X (columns) into one worksheet per page.
 */
export async function pdfToXlsx(
  bytes: Uint8Array,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  const XLSX = await import('xlsx')
  const pdfDoc = await getPdfDocument(bytes)
  const total = pdfDoc.numPages
  const wb = XLSX.utils.book_new()

  for (let i = 1; i <= total; i++) {
    const page = await pdfDoc.getPage(i)
    const content = await page.getTextContent()
    const items = (content.items as unknown as PdfTextItem[]).filter((it) => typeof it.str === 'string')

    const rowMap = new Map<number, { x: number; str: string }[]>()
    for (const it of items) {
      if (!it.str.trim()) continue
      const x = it.transform[4]
      const y = Math.round(it.transform[5] / 5) * 5
      if (!rowMap.has(y)) rowMap.set(y, [])
      rowMap.get(y)!.push({ x, str: it.str.trim() })
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => b - a)
    const aoa: string[][] = sortedYs.map((y) =>
      rowMap
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str)
    )

    const ws = XLSX.utils.aoa_to_sheet(aoa)
    XLSX.utils.book_append_sheet(wb, ws, `Page_${i}`)
    onProgress?.(Math.round((i / total) * 90))
  }

  await pdfDoc.cleanup()
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  onProgress?.(100)
  return new Uint8Array(out)
}

/**
 * PDF -> PPTX (Pure JS, Lazy-Loaded)
 * Renders each PDF page to high-res JPEG and places it cleanly on a PowerPoint slide.
 */
export async function pdfToPptx(
  bytes: Uint8Array,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  const PptxGenJS = (await import('pptxgenjs')).default
  const pdfDoc = await getPdfDocument(bytes)
  const total = pdfDoc.numPages

  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_16x9'

  for (let i = 1; i <= total; i++) {
    const page = await pdfDoc.getPage(i)
    const viewport = page.getViewport({ scale: 1.5 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d')!
    await page.render({ canvasContext: ctx, viewport, canvas }).promise

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88)
    const slide = pptx.addSlide()
    slide.addImage({
      data: dataUrl,
      x: 0,
      y: 0,
      w: '100%',
      h: '100%',
      sizing: { type: 'contain', w: 10, h: 5.625 },
    })
    onProgress?.(Math.round((i / total) * 90))
  }

  await pdfDoc.cleanup()
  const blob = (await pptx.write({ outputType: 'blob' })) as Blob
  onProgress?.(100)
  return new Uint8Array(await blob.arrayBuffer())
}
