import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from '@cantoo/pdf-lib'
import { unzlibSync } from 'fflate'
import { getPdfDocument } from './pdfjs'

export type CompressionLevel = 'low' | 'medium' | 'high'

export interface CompressResult {
  bytes: Uint8Array
  originalSize: number
  compressedSize: number
  savedPercent: number
  strategy: string
}

async function recompressJpegBytes(
  jpegBytes: Uint8Array,
  maxDimension: number,
  quality: number
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  try {
    const copy = new Uint8Array(jpegBytes.byteLength)
    copy.set(jpegBytes)
    const blob = new Blob([copy], { type: 'image/jpeg' })
    const bitmap = await createImageBitmap(blob)
    const { width: origW, height: origH } = bitmap

    const scale = Math.min(1, maxDimension / Math.max(origW, origH))
    const targetW = Math.max(1, Math.round(origW * scale))
    const targetH = Math.max(1, Math.round(origH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return null
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, targetW, targetH)
    bitmap.close()

    const outBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    )
    if (!outBlob) return null

    const outBytes = new Uint8Array(await outBlob.arrayBuffer())
    if (outBytes.byteLength >= jpegBytes.byteLength) return null
    return { bytes: outBytes, width: targetW, height: targetH }
  } catch {
    return null
  }
}

async function recompressFlateRgbImage(
  stream: PDFRawStream,
  maxDimension: number,
  quality: number
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  try {
    const wObj = stream.dict.get(PDFName.of('Width'))
    const hObj = stream.dict.get(PDFName.of('Height'))
    const bpcObj = stream.dict.get(PDFName.of('BitsPerComponent'))
    const csObj = stream.dict.get(PDFName.of('ColorSpace'))
    const smask = stream.dict.get(PDFName.of('SMask'))

    // Only safely convert opaque 8-bit DeviceRGB Flate images without soft masks
    if (smask) return null
    if (!(wObj instanceof PDFNumber) || !(hObj instanceof PDFNumber)) return null
    if (bpcObj instanceof PDFNumber && bpcObj.asNumber() !== 8) return null
    if (csObj !== PDFName.of('DeviceRGB')) return null

    const origW = wObj.asNumber()
    const origH = hObj.asNumber()
    if (origW <= 0 || origH <= 0) return null

    const rawRgb = unzlibSync(stream.contents)
    if (rawRgb.byteLength !== origW * origH * 3) return null

    const rgba = new Uint8ClampedArray(origW * origH * 4)
    for (let i = 0, j = 0; i < rawRgb.byteLength; i += 3, j += 4) {
      rgba[j] = rawRgb[i]
      rgba[j + 1] = rawRgb[i + 1]
      rgba[j + 2] = rawRgb[i + 2]
      rgba[j + 3] = 255
    }

    const srcCanvas = document.createElement('canvas')
    srcCanvas.width = origW
    srcCanvas.height = origH
    const srcCtx = srcCanvas.getContext('2d')
    if (!srcCtx) return null
    srcCtx.putImageData(new ImageData(rgba, origW, origH), 0, 0)

    const scale = Math.min(1, maxDimension / Math.max(origW, origH))
    const targetW = Math.max(1, Math.round(origW * scale))
    const targetH = Math.max(1, Math.round(origH * scale))

    const dstCanvas = document.createElement('canvas')
    dstCanvas.width = targetW
    dstCanvas.height = targetH
    const dstCtx = dstCanvas.getContext('2d')
    if (!dstCtx) return null
    dstCtx.imageSmoothingEnabled = true
    dstCtx.imageSmoothingQuality = 'high'
    dstCtx.drawImage(srcCanvas, 0, 0, targetW, targetH)

    const outBlob = await new Promise<Blob | null>((resolve) =>
      dstCanvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    )
    if (!outBlob) return null

    const outBytes = new Uint8Array(await outBlob.arrayBuffer())
    if (outBytes.byteLength >= stream.contents.byteLength) return null
    return { bytes: outBytes, width: targetW, height: targetH }
  } catch {
    return null
  }
}

/**
 * Smart Vector-Preserving Compress PDF engine:
 * 1. Keeps all vector text, fonts, and tables 100% sharp & selectable.
 * 2. Recompresses both JPEG (/DCTDecode) and opaque RGB (/FlateDecode) images in-place.
 * 3. If `high` mode still couldn't reduce size by >= 15%, falls back to High-DPI (1.75x) rasterization
 *    so text remains crisp while significantly shrinking file size.
 */
export async function compressPdf(
  bytes: Uint8Array,
  level: CompressionLevel,
  onProgress?: (pct: number) => void
): Promise<CompressResult> {
  const originalSize = bytes.byteLength
  onProgress?.(10)

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })

  doc.setTitle('')
  doc.setAuthor('')
  doc.setSubject('')
  doc.setKeywords([])
  doc.setProducer('offPDF')
  doc.setCreator('')

  if (level === 'low') {
    onProgress?.(50)
    const out = await PDFDocument.create()
    const pages = await out.copyPages(doc, doc.getPageIndices())
    pages.forEach((p) => out.addPage(p))
    const compressed = await out.save({ useObjectStreams: true, addDefaultPage: false })
    onProgress?.(100)
    const finalBytes = compressed.byteLength < originalSize ? compressed : bytes
    return {
      bytes: finalBytes,
      originalSize,
      compressedSize: finalBytes.byteLength,
      savedPercent: Math.max(0, Math.round((1 - finalBytes.byteLength / originalSize) * 100)),
      strategy: 'Lossless (teks vektor tetap 100% tajam)',
    }
  }

  const maxDim = level === 'medium' ? 1600 : 1100
  const quality = level === 'medium' ? 0.78 : 0.62

  const indirectObjects = doc.context.enumerateIndirectObjects()
  const imageStreams: { stream: PDFRawStream; kind: 'jpeg' | 'flate' }[] = []

  for (const [, obj] of indirectObjects) {
    if (obj instanceof PDFRawStream) {
      const subtype = obj.dict.get(PDFName.of('Subtype'))
      const filter = obj.dict.get(PDFName.of('Filter'))
      if (subtype === PDFName.of('Image') && obj.contents.byteLength > 8 * 1024) {
        if (filter === PDFName.of('DCTDecode')) {
          imageStreams.push({ stream: obj, kind: 'jpeg' })
        } else if (filter === PDFName.of('FlateDecode')) {
          imageStreams.push({ stream: obj, kind: 'flate' })
        }
      }
    }
  }

  let imagesOptimized = 0
  for (let i = 0; i < imageStreams.length; i++) {
    const { stream, kind } = imageStreams[i]
    const res =
      kind === 'jpeg'
        ? await recompressJpegBytes(stream.contents, maxDim, quality)
        : await recompressFlateRgbImage(stream, maxDim, quality)

    if (res) {
      ;(stream as unknown as { contents: Uint8Array }).contents = res.bytes
      stream.dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'))
      stream.dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'))
      stream.dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8))
      stream.dict.set(PDFName.of('Width'), PDFNumber.of(res.width))
      stream.dict.set(PDFName.of('Height'), PDFNumber.of(res.height))
      stream.dict.set(PDFName.of('Length'), PDFNumber.of(res.bytes.byteLength))
      stream.dict.delete(PDFName.of('DecodeParms'))
      imagesOptimized++
    }
    onProgress?.(15 + Math.round(((i + 1) / Math.max(1, imageStreams.length)) * 55))
  }

  const smartCompressed = await doc.save({ useObjectStreams: true, addDefaultPage: false })

  // Return Smart Compress if it's medium mode OR if high mode already saved >= 15%
  if (level === 'medium' || smartCompressed.byteLength < originalSize * 0.85) {
    onProgress?.(100)
    const finalBytes = smartCompressed.byteLength < originalSize ? smartCompressed : bytes
    return {
      bytes: finalBytes,
      originalSize,
      compressedSize: finalBytes.byteLength,
      savedPercent: Math.max(0, Math.round((1 - finalBytes.byteLength / originalSize) * 100)),
      strategy:
        imagesOptimized > 0
          ? `Smart Compress (${imagesOptimized} gambar dikompresi, teks vektor tetap 100% tajam)`
          : 'Smart Compress (struktur dioptimasi, teks vektor tetap 100% tajam)',
    }
  }

  // Fallback for `high` mode when smart compression saved < 15% (e.g. huge embedded fonts / complex vector/PNG):
  // Render at 1.75x High-DPI + JPEG 0.70 so text stays crisp & readable while shrinking size significantly!
  const pdfJsDoc = await getPdfDocument(bytes)
  const outDoc = await PDFDocument.create()
  const total = pdfJsDoc.numPages

  for (let i = 1; i <= total; i++) {
    const page = await pdfJsDoc.getPage(i)
    const origViewport = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: 1.75 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d')!
    await page.render({ canvasContext: ctx, viewport, canvas }).promise

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.7)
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
    onProgress?.(70 + Math.round((i / total) * 30))
  }

  await pdfJsDoc.cleanup()
  const rasterCompressed = await outDoc.save({ useObjectStreams: true })
  const best =
    rasterCompressed.byteLength < smartCompressed.byteLength ? rasterCompressed : smartCompressed
  const finalBytes = best.byteLength < originalSize ? best : bytes

  return {
    bytes: finalBytes,
    originalSize,
    compressedSize: finalBytes.byteLength,
    savedPercent: Math.max(0, Math.round((1 - finalBytes.byteLength / originalSize) * 100)),
    strategy:
      finalBytes === rasterCompressed
        ? 'High-DPI Compress (1.75x — jauh lebih kecil & teks tetap tajam)'
        : 'Smart Compress (teks vektor tetap 100% tajam)',
  }
}
