import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileText,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react'
import type { ToolDef } from '../tools/catalog'
import { FileDropzone } from './FileDropzone'
import { downloadBytes, formatBytes, readFileAsUint8Array, stripExt } from '../utils/file'
import {
  addPageNumbers,
  addWatermark,
  cropPdf,
  imagesToPdf,
  mergePdfs,
  organizePdf,
  pdfToImages,
  protectPdf,
  redactPdf,
  rotatePdf,
  signPdf,
  splitPdf,
  unlockPdf,
  type RedactBox,
} from '../engines/corePdf'
import { renderPdfPageToCanvas, renderPdfThumbnails } from '../engines/pdfjs'
import type { CompressionLevel } from '../engines/lazyCompress'
import {
  addHeaderFooter,
  addPdfMargins,
  annotatePdfText,
  comparePdfs,
  extractPdfImages,
  markdownOrHtmlToPdf,
  nUpPdf,
  pdfToMarkdown,
  readPdfMetadata,
  resizePdf,
  updatePdfMetadata,
  type CompareDiffLine,
  type PdfMetadata,
} from '../engines/extraPdf'

interface ToolWorkspaceProps {
  tool: ToolDef
  onBack: () => void
}

interface OrganizeItem {
  id: string
  index: number
  thumb: string
  rotation: number
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({ tool, onBack }) => {
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number>(0)
  const [statusText, setStatusText] = useState<string>('')
  const [error, setError] = useState<string>('')
  const [resultInfo, setResultInfo] = useState<string>('')

  // Split
  const [splitMode, setSplitMode] = useState<'all' | 'range'>('range')
  const [splitRange, setSplitRange] = useState('1-2')

  // Rotate
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90)
  const [rotateRange, setRotateRange] = useState('')

  // Organize
  const [orgPages, setOrgPages] = useState<OrganizeItem[]>([])

  // JPG to PDF
  const [imgPageSize, setImgPageSize] = useState<'fit' | 'a4' | 'letter'>('a4')
  const [imgMargin, setImgMargin] = useState(20)

  // PDF to JPG
  const [outImgFormat, setOutImgFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg')
  const [outImgScale, setOutImgScale] = useState(1.5)

  // Page Numbers
  const [pnPos, setPnPos] = useState<
    'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right'
  >('bottom-center')
  const [pnStart, setPnStart] = useState(1)
  const [pnSize, setPnSize] = useState(12)
  const [pnFormat, setPnFormat] = useState<'n' | 'n-of-total'>('n-of-total')

  // Watermark
  const [wmText, setWmText] = useState('CONFIDENTIAL')
  const [wmOpacity, setWmOpacity] = useState(0.25)
  const [wmSize, setWmSize] = useState(48)
  const [wmRotate, setWmRotate] = useState(45)
  const [wmColor, setWmColor] = useState('#e5322d')

  // Crop
  const [cropTop, setCropTop] = useState(20)
  const [cropRight, setCropRight] = useState(20)
  const [cropBottom, setCropBottom] = useState(20)
  const [cropLeft, setCropLeft] = useState(20)

  // Sign
  const sigCanvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawingSig, setIsDrawingSig] = useState(false)
  const [sigPage, setSigPage] = useState(1)
  const [sigX, setSigX] = useState(60)
  const [sigY, setSigY] = useState(75)
  const [sigWidth, setSigWidth] = useState(28)

  // Protect / Unlock
  const [password, setPassword] = useState('')

  // Redact
  const [redactPreviewUrl, setRedactPreviewUrl] = useState<string>('')
  const [redactPage, setRedactPage] = useState(0)
  const [redactBoxes, setRedactBoxes] = useState<RedactBox[]>([])
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null)
  const [dragCurr, setDragCurr] = useState<{ x: number; y: number } | null>(null)

  // Compress (lazy)
  const [compressLevel, setCompressLevel] = useState<CompressionLevel>('medium')

  // OCR (lazy)
  const [ocrLang, setOcrLang] = useState<'ind' | 'eng' | 'eng+ind'>('ind')
  const [ocrText, setOcrText] = useState('')

  // Metadata
  const [meta, setMeta] = useState<PdfMetadata>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  })

  // Compare
  const [compareDiffs, setCompareDiffs] = useState<CompareDiffLine[]>([])

  // N-Up
  const [nupCount, setNupCount] = useState<2 | 4>(2)

  // Header & Footer
  const [hfHeader, setHfHeader] = useState('')
  const [hfFooter, setHfFooter] = useState('Dokumen Rahasia — offPDF')
  const [hfSize, setHfSize] = useState(10)
  const [hfAlign, setHfAlign] = useState<'left' | 'center' | 'right'>('center')

  // Annotate
  const [annText, setAnnText] = useState('DISETUJUI')
  const [annPage, setAnnPage] = useState(1)
  const [annX, setAnnX] = useState(10)
  const [annY, setAnnY] = useState(15)
  const [annSize, setAnnSize] = useState(18)
  const [annColor, setAnnColor] = useState('#e5322d')

  // Markdown / HTML to PDF
  const [mdInput, setMdInput] = useState(
    '# Judul Dokumen\n\nTulis atau tempel teks **Markdown** atau HTML di sini.\n\n## Subjudul\nDokumen ini akan dikonversi ke PDF secara 100% offline.'
  )

  // Resize PDF
  const [resizeTarget, setResizeTarget] = useState<'a4' | 'letter' | 'legal'>('a4')
  const [resizeOrient, setResizeOrient] = useState<'portrait' | 'landscape'>('portrait')

  // PDF Margins
  const [marginTop, setMarginTop] = useState(36)
  const [marginRight, setMarginRight] = useState(36)
  const [marginBottom, setMarginBottom] = useState(36)
  const [marginLeft, setMarginLeft] = useState(36)

  useEffect(() => {
    setFiles([])
    setError('')
    setResultInfo('')
    setProgress(0)
    setStatusText('')
    setOrgPages([])
    setRedactBoxes([])
    setRedactPreviewUrl('')
    setOcrText('')
    setCompareDiffs([])
  }, [tool.id])

  // Load metadata when file is selected for metadata tool
  useEffect(() => {
    if (tool.id !== 'metadata' || files.length === 0) return
    let cancelled = false
    ;(async () => {
      try {
        const bytes = await readFileAsUint8Array(files[0])
        const m = await readPdfMetadata(bytes)
        if (!cancelled) setMeta(m)
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [tool.id, files])

  // Load text file into mdInput when uploaded in md-to-pdf
  useEffect(() => {
    if (tool.id !== 'md-to-pdf' || files.length === 0) return
    files[0].text().then((t) => setMdInput(t)).catch(() => {})
  }, [tool.id, files])

  // Load thumbnails for Organize PDF
  useEffect(() => {
    if (tool.id !== 'organize' || files.length === 0) return
    let cancelled = false
    ;(async () => {
      try {
        setBusy(true)
        setStatusText('Membuat thumbnail halaman...')
        const bytes = await readFileAsUint8Array(files[0])
        const thumbs = await renderPdfThumbnails(bytes, 0.35)
        if (!cancelled) {
          setOrgPages(
            thumbs.map((thumb, idx) => ({
              id: `p-${idx}-${Date.now()}`,
              index: idx,
              thumb,
              rotation: 0,
            }))
          )
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat thumbnail.')
      } finally {
        if (!cancelled) {
          setBusy(false)
          setStatusText('')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [tool.id, files])

  // Load preview for Redact PDF
  useEffect(() => {
    if (tool.id !== 'redact' || files.length === 0) return
    let cancelled = false
    ;(async () => {
      try {
        setBusy(true)
        const bytes = await readFileAsUint8Array(files[0])
        const { canvas } = await renderPdfPageToCanvas(bytes, redactPage, 1.2)
        if (!cancelled) setRedactPreviewUrl(canvas.toDataURL('image/jpeg', 0.85))
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat pratinjau halaman.')
      } finally {
        if (!cancelled) setBusy(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [tool.id, files, redactPage])

  const handleAddFiles = (incoming: File[]) => {
    setError('')
    setResultInfo('')
    if (tool.multiple) {
      setFiles((prev) => [...prev, ...incoming])
    } else {
      setFiles([incoming[0]])
      setRedactPage(0)
      setRedactBoxes([])
    }
  }

  const moveFile = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const clearSignature = () => {
    const c = sigCanvasRef.current
    if (!c) return
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
  }

  const handleProcess = async () => {
    if (files.length === 0 && tool.id !== 'md-to-pdf') return
    setBusy(true)
    setError('')
    setResultInfo('')
    setProgress(0)
    setStatusText('Memproses secara lokal...')

    try {
      const base = files[0] ? stripExt(files[0].name) : 'dokumen'

      switch (tool.id) {
        case 'merge': {
          if (files.length < 2) throw new Error('Pilih minimal 2 file PDF untuk digabungkan.')
          const bufs = await Promise.all(files.map(readFileAsUint8Array))
          const out = await mergePdfs(bufs)
          downloadBytes(out, `${base}_merged.pdf`)
          setResultInfo(`Berhasil menggabungkan ${files.length} file (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'split': {
          const bytes = await readFileAsUint8Array(files[0])
          const res = await splitPdf(bytes, splitMode, splitRange, base)
          downloadBytes(res.bytes, res.name, res.mime)
          setResultInfo(`Berhasil memisahkan PDF → ${res.name} (${formatBytes(res.bytes.byteLength)}).`)
          break
        }
        case 'organize': {
          if (orgPages.length === 0) throw new Error('Tidak ada halaman tersisa.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await organizePdf(
            bytes,
            orgPages.map((p) => ({ index: p.index, rotation: p.rotation }))
          )
          downloadBytes(out, `${base}_organized.pdf`)
          setResultInfo(`Berhasil menyusun ${orgPages.length} halaman (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'rotate': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await rotatePdf(bytes, rotateAngle, rotateRange)
          downloadBytes(out, `${base}_rotated.pdf`)
          setResultInfo(`Halaman berhasil diputar ${rotateAngle}° (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'jpg-to-pdf': {
          const imgs = await Promise.all(
            files.map(async (f) => ({
              bytes: await readFileAsUint8Array(f),
              type: f.type,
              name: f.name,
            }))
          )
          const out = await imagesToPdf(imgs, { pageSize: imgPageSize, margin: imgMargin })
          downloadBytes(out, `${base}_images.pdf`)
          setResultInfo(`Berhasil mengonversi ${files.length} gambar ke PDF (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'pdf-to-jpg': {
          const bytes = await readFileAsUint8Array(files[0])
          const res = await pdfToImages(
            bytes,
            { format: outImgFormat, quality: 0.9, scale: outImgScale },
            base,
            setProgress
          )
          downloadBytes(res.bytes, res.name, res.mime)
          setResultInfo(`Berhasil mengonversi PDF ke gambar → ${res.name} (${formatBytes(res.bytes.byteLength)}).`)
          break
        }
        case 'page-numbers': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await addPageNumbers(bytes, {
            position: pnPos,
            startFrom: pnStart,
            fontSize: pnSize,
            format: pnFormat,
          })
          downloadBytes(out, `${base}_numbered.pdf`)
          setResultInfo(`Nomor halaman ditambahkan (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'watermark': {
          if (!wmText.trim()) throw new Error('Teks watermark tidak boleh kosong.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await addWatermark(bytes, {
            text: wmText,
            opacity: wmOpacity,
            fontSize: wmSize,
            rotation: wmRotate,
            color: wmColor,
          })
          downloadBytes(out, `${base}_watermarked.pdf`)
          setResultInfo(`Watermark berhasil ditambahkan (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'crop': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await cropPdf(bytes, {
            top: cropTop,
            right: cropRight,
            bottom: cropBottom,
            left: cropLeft,
          })
          downloadBytes(out, `${base}_cropped.pdf`)
          setResultInfo(`PDF berhasil dipotong (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'sign': {
          const c = sigCanvasRef.current
          if (!c) throw new Error('Canvas tanda tangan tidak tersedia.')
          const dataUrl = c.toDataURL('image/png')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await signPdf(bytes, dataUrl, {
            pageIndex: Math.max(0, sigPage - 1),
            xPct: sigX,
            yPct: sigY,
            widthPct: sigWidth,
          })
          downloadBytes(out, `${base}_signed.pdf`)
          setResultInfo(`Tanda tangan berhasil dibubuhkan (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'protect': {
          if (!password) throw new Error('Masukkan password terlebih dahulu.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await protectPdf(bytes, password)
          downloadBytes(out, `${base}_protected.pdf`)
          setResultInfo(`PDF berhasil dikunci dengan password (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'unlock': {
          if (!password) throw new Error('Masukkan password PDF saat ini.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await unlockPdf(bytes, password)
          downloadBytes(out, `${base}_unlocked.pdf`)
          setResultInfo(`Proteksi password berhasil dihapus (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'redact': {
          if (redactBoxes.length === 0) throw new Error('Tarik kotak hitam pada pratinjau untuk menyensor area.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await redactPdf(bytes, redactBoxes, setProgress)
          downloadBytes(out, `${base}_redacted.pdf`)
          setResultInfo(`Area berhasil disensor permanen (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'compress': {
          setStatusText('Memuat modul Compress PDF (lazy-load)...')
          const { compressPdf } = await import('../engines/lazyCompress')
          const bytes = await readFileAsUint8Array(files[0])
          const res = await compressPdf(bytes, compressLevel, setProgress)
          downloadBytes(res.bytes, `${base}_compressed.pdf`)
          setResultInfo(
            `Berhasil dikompresi: ${formatBytes(res.originalSize)} → ${formatBytes(res.compressedSize)} (hemat ${res.savedPercent}%). Mode: ${res.strategy}.`
          )
          break
        }
        case 'ocr': {
          setStatusText('Memuat modul OCR Tesseract WASM (lazy-load)...')
          const { ocrPdf } = await import('../engines/lazyOcr')
          const bytes = await readFileAsUint8Array(files[0])
          const res = await ocrPdf(bytes, ocrLang, (pct, msg) => {
            setProgress(pct)
            setStatusText(msg)
          })
          setOcrText(res.fullText)
          setResultInfo(`OCR selesai untuk ${res.pages.length} halaman.`)
          break
        }
        case 'docx-to-pdf': {
          setStatusText('Memuat modul Word to PDF (lazy-load)...')
          const { docxToPdf } = await import('../engines/lazyOffice')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await docxToPdf(bytes, setProgress)
          downloadBytes(out, `${base}.pdf`)
          setResultInfo(`Word berhasil dikonversi ke PDF (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'xlsx-to-pdf': {
          setStatusText('Memuat modul Excel to PDF (lazy-load)...')
          const { xlsxToPdf } = await import('../engines/lazyOffice')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await xlsxToPdf(bytes, setProgress)
          downloadBytes(out, `${base}.pdf`)
          setResultInfo(`Excel berhasil dikonversi ke PDF (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'pdf-to-docx': {
          setStatusText('Memuat modul PDF to Word (lazy-load)...')
          const { pdfToDocx } = await import('../engines/lazyOffice')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await pdfToDocx(bytes, setProgress)
          downloadBytes(
            out,
            `${base}.docx`,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          )
          setResultInfo(`PDF berhasil dikonversi ke Word (.docx) (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'pdf-to-xlsx': {
          setStatusText('Memuat modul PDF to Excel (lazy-load)...')
          const { pdfToXlsx } = await import('../engines/lazyOffice')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await pdfToXlsx(bytes, setProgress)
          downloadBytes(
            out,
            `${base}.xlsx`,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          )
          setResultInfo(`PDF berhasil dikonversi ke Excel (.xlsx) (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'pdf-to-pptx': {
          setStatusText('Memuat modul PDF to PowerPoint (lazy-load)...')
          const { pdfToPptx } = await import('../engines/lazyOffice')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await pdfToPptx(bytes, setProgress)
          downloadBytes(
            out,
            `${base}.pptx`,
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          )
          setResultInfo(
            `PDF berhasil dikonversi ke PowerPoint (.pptx) (${formatBytes(out.byteLength)}).`
          )
          break
        }
        case 'metadata': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await updatePdfMetadata(bytes, meta)
          downloadBytes(out, `${base}_metadata.pdf`)
          setResultInfo(`Metadata PDF berhasil diperbarui (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'extract-images': {
          const bytes = await readFileAsUint8Array(files[0])
          const res = await extractPdfImages(bytes, base)
          downloadBytes(res.bytes, res.name, res.mime)
          setResultInfo(
            `Berhasil mengekstrak ${res.count} gambar → ${res.name} (${formatBytes(res.bytes.byteLength)}).`
          )
          break
        }
        case 'compare': {
          if (files.length < 2) throw new Error('Pilih 2 file PDF untuk dibandingkan.')
          const bytesA = await readFileAsUint8Array(files[0])
          const bytesB = await readFileAsUint8Array(files[1])
          const res = await comparePdfs(bytesA, bytesB)
          setCompareDiffs(res.diffs)
          setResultInfo(
            `Perbandingan selesai: +${res.addedCount} baris ditambah, -${res.removedCount} baris dihapus.`
          )
          break
        }
        case 'pdf-to-markdown': {
          const bytes = await readFileAsUint8Array(files[0])
          const md = await pdfToMarkdown(bytes)
          setOcrText(md)
          setResultInfo('Berhasil mengekstrak teks PDF ke format Markdown.')
          break
        }
        case 'nup': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await nUpPdf(bytes, nupCount)
          downloadBytes(out, `${base}_${nupCount}up.pdf`)
          setResultInfo(`Berhasil menyusun ${nupCount}-in-1 per lembar (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'header-footer': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await addHeaderFooter(bytes, {
            header: hfHeader,
            footer: hfFooter,
            fontSize: hfSize,
            align: hfAlign,
          })
          downloadBytes(out, `${base}_header_footer.pdf`)
          setResultInfo(`Header & Footer berhasil ditambahkan (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'annotate': {
          if (!annText.trim()) throw new Error('Teks anotasi tidak boleh kosong.')
          const bytes = await readFileAsUint8Array(files[0])
          const out = await annotatePdfText(bytes, {
            pageIndex: Math.max(0, annPage - 1),
            text: annText,
            xPct: annX,
            yPct: annY,
            fontSize: annSize,
            color: annColor,
          })
          downloadBytes(out, `${base}_annotated.pdf`)
          setResultInfo(`Anotasi teks berhasil ditambahkan (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'md-to-pdf': {
          if (!mdInput.trim()) throw new Error('Tulis atau tempel teks Markdown/HTML terlebih dahulu.')
          const out = await markdownOrHtmlToPdf(mdInput)
          downloadBytes(out, `${base}.pdf`)
          setResultInfo(`Markdown/HTML berhasil dikonversi ke PDF (${formatBytes(out.byteLength)}).`)
          break
        }
        case 'resize': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await resizePdf(bytes, {
            targetSize: resizeTarget,
            orientation: resizeOrient,
          })
          downloadBytes(out, `${base}_${resizeTarget}.pdf`)
          setResultInfo(
            `Halaman berhasil diubah ke ${resizeTarget.toUpperCase()} (${resizeOrient}) (${formatBytes(out.byteLength)}).`
          )
          break
        }
        case 'margins': {
          const bytes = await readFileAsUint8Array(files[0])
          const out = await addPdfMargins(bytes, {
            top: marginTop,
            right: marginRight,
            bottom: marginBottom,
            left: marginLeft,
          })
          downloadBytes(out, `${base}_margins.pdf`)
          setResultInfo(`Margin putih berhasil ditambahkan (${formatBytes(out.byteLength)}).`)
          break
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat memproses file.')
    } finally {
      setBusy(false)
      setStatusText('')
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <button
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke semua alat
      </button>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Stage (Dropzone + Files + Progress + Output) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <FileDropzone accept={tool.accept} multiple={tool.multiple} onFiles={handleAddFiles} />

            {/* File list */}
            {files.length > 0 && (
              <div className="mt-5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  File Dipilih ({files.length})
                </p>
                {files.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-red-500" />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-100">{f.name}</span>
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        ({formatBytes(f.size)})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {tool.multiple && (
                        <>
                          <button
                            onClick={() => moveFile(idx, -1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                            title="Naikkan"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => moveFile(idx, 1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                            title="Turunkan"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Hapus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Progress */}
            {busy && (
              <div className="mt-5 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                  <span>{statusText || 'Memproses...'}</span>
                  {progress > 0 && <span className="ml-auto font-bold">{progress}%</span>}
                </div>
                {progress > 0 && (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div className="h-full bg-red-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Settings & Action Panel */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{tool.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {tool.description}
              </p>
            </div>

        {/* Tool-specific options */}
        {files.length > 0 && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {tool.id === 'split' && (
              <div className="space-y-3">
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={splitMode === 'range'}
                      onChange={() => setSplitMode('range')}
                    />
                    Rentang halaman tertentu (1 PDF)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={splitMode === 'all'}
                      onChange={() => setSplitMode('all')}
                    />
                    Pisahkan tiap halaman (ZIP)
                  </label>
                </div>
                {splitMode === 'range' && (
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    placeholder="Contoh: 1-3, 5, 8-10"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                )}
              </div>
            )}

            {tool.id === 'organize' && (
              <div>
                <p className="mb-3 text-xs text-slate-600">
                  Atur urutan, putar, atau hapus halaman sebelum disimpan:
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {orgPages.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-2"
                    >
                      <img
                        src={p.thumb}
                        alt={`Halaman ${p.index + 1}`}
                        style={{ transform: `rotate(${p.rotation}deg)` }}
                        className="h-28 w-auto object-contain transition-transform"
                      />
                      <span className="mt-1 text-xs font-medium text-slate-600">Hal. {p.index + 1}</span>
                      <div className="mt-1.5 flex gap-1">
                        <button
                          onClick={() =>
                            setOrgPages((prev) => {
                              if (idx === 0) return prev
                              const n = [...prev]
                              ;[n[idx - 1], n[idx]] = [n[idx], n[idx - 1]]
                              return n
                            })
                          }
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-xs hover:bg-slate-200"
                        >
                          ←
                        </button>
                        <button
                          onClick={() =>
                            setOrgPages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, rotation: (item.rotation + 90) % 360 } : item
                              )
                            )
                          }
                          className="rounded bg-slate-100 p-1 hover:bg-slate-200"
                          title="Putar 90°"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => setOrgPages((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded bg-red-50 p-1 text-red-600 hover:bg-red-100"
                          title="Hapus halaman"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() =>
                            setOrgPages((prev) => {
                              if (idx === prev.length - 1) return prev
                              const n = [...prev]
                              ;[n[idx + 1], n[idx]] = [n[idx], n[idx + 1]]
                              return n
                            })
                          }
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-xs hover:bg-slate-200"
                        >
                          →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'rotate' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Sudut Putar</label>
                  <select
                    value={rotateAngle}
                    onChange={(e) => setRotateAngle(Number(e.target.value) as 90 | 180 | 270)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value={90}>90° Searah Jarum Jam</option>
                    <option value={180}>180° Terbalik</option>
                    <option value={270}>270° (90° Berlawanan)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Halaman (kosongkan = semua)
                  </label>
                  <input
                    type="text"
                    value={rotateRange}
                    onChange={(e) => setRotateRange(e.target.value)}
                    placeholder="Contoh: 1-3, 5"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {tool.id === 'jpg-to-pdf' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran Halaman</label>
                  <select
                    value={imgPageSize}
                    onChange={(e) => setImgPageSize(e.target.value as 'fit' | 'a4' | 'letter')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="a4">A4</option>
                    <option value="letter">Letter</option>
                    <option value="fit">Sesuai Ukuran Gambar</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Margin (pt)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={imgMargin}
                    onChange={(e) => setImgMargin(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {tool.id === 'pdf-to-jpg' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Format Gambar</label>
                  <select
                    value={outImgFormat}
                    onChange={(e) => setOutImgFormat(e.target.value as 'image/jpeg' | 'image/png')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="image/jpeg">JPG (lebih kecil)</option>
                    <option value="image/png">PNG (lossless)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Resolusi (Skala)</label>
                  <select
                    value={outImgScale}
                    onChange={(e) => setOutImgScale(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value={1}>Standar (1x)</option>
                    <option value={1.5}>Tinggi (1.5x)</option>
                    <option value={2}>Sangat Tinggi (2x)</option>
                  </select>
                </div>
              </div>
            )}

            {tool.id === 'page-numbers' && (
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Posisi</label>
                  <select
                    value={pnPos}
                    onChange={(e) => setPnPos(e.target.value as typeof pnPos)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
                  >
                    <option value="bottom-center">Bawah Tengah</option>
                    <option value="bottom-right">Bawah Kanan</option>
                    <option value="bottom-left">Bawah Kiri</option>
                    <option value="top-center">Atas Tengah</option>
                    <option value="top-right">Atas Kanan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Format</label>
                  <select
                    value={pnFormat}
                    onChange={(e) => setPnFormat(e.target.value as 'n' | 'n-of-total')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
                  >
                    <option value="n-of-total">1 / N</option>
                    <option value="n">1, 2, 3...</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Mulai Dari</label>
                  <input
                    type="number"
                    min={1}
                    value={pnStart}
                    onChange={(e) => setPnStart(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran Font</label>
                  <input
                    type="number"
                    min={8}
                    max={36}
                    value={pnSize}
                    onChange={(e) => setPnSize(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {tool.id === 'watermark' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Teks Watermark</label>
                  <input
                    type="text"
                    value={wmText}
                    onChange={(e) => setWmText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Opasitas ({Math.round(wmOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran</label>
                    <input
                      type="number"
                      value={wmSize}
                      onChange={(e) => setWmSize(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Sudut</label>
                    <input
                      type="number"
                      value={wmRotate}
                      onChange={(e) => setWmRotate(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Warna</label>
                    <input
                      type="color"
                      value={wmColor}
                      onChange={(e) => setWmColor(e.target.value)}
                      className="h-9 w-full rounded border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {tool.id === 'crop' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Atas (pt)', cropTop, setCropTop],
                  ['Kanan (pt)', cropRight, setCropRight],
                  ['Bawah (pt)', cropBottom, setCropBottom],
                  ['Kiri (pt)', cropLeft, setCropLeft],
                ].map(([label, val, setter]) => (
                  <div key={label as string}>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      {label as string}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={val as number}
                      onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            {tool.id === 'sign' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600">Gambar Tanda Tangan</label>
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                  >
                    <Eraser className="h-3.5 w-3.5" /> Bersihkan
                  </button>
                </div>
                <canvas
                  ref={sigCanvasRef}
                  width={460}
                  height={140}
                  onPointerDown={(e) => {
                    const c = sigCanvasRef.current
                    if (!c) return
                    const rect = c.getBoundingClientRect()
                    const ctx = c.getContext('2d')!
                    ctx.strokeStyle = '#0f172a'
                    ctx.lineWidth = 2.5
                    ctx.lineCap = 'round'
                    ctx.beginPath()
                    ctx.moveTo(
                      ((e.clientX - rect.left) / rect.width) * c.width,
                      ((e.clientY - rect.top) / rect.height) * c.height
                    )
                    setIsDrawingSig(true)
                  }}
                  onPointerMove={(e) => {
                    if (!isDrawingSig) return
                    const c = sigCanvasRef.current
                    if (!c) return
                    const rect = c.getBoundingClientRect()
                    const ctx = c.getContext('2d')!
                    ctx.lineTo(
                      ((e.clientX - rect.left) / rect.width) * c.width,
                      ((e.clientY - rect.top) / rect.height) * c.height
                    )
                    ctx.stroke()
                  }}
                  onPointerUp={() => setIsDrawingSig(false)}
                  onPointerLeave={() => setIsDrawingSig(false)}
                  className="w-full touch-none rounded-lg border border-slate-300 bg-white"
                />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Halaman</label>
                    <input
                      type="number"
                      min={1}
                      value={sigPage}
                      onChange={(e) => setSigPage(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Posisi X (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      value={sigX}
                      onChange={(e) => setSigX(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Posisi Y (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      value={sigY}
                      onChange={(e) => setSigY(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Lebar (%)</label>
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={sigWidth}
                      onChange={(e) => setSigWidth(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {(tool.id === 'protect' || tool.id === 'unlock') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {tool.id === 'protect' ? 'Password Baru untuk Mengunci PDF' : 'Password PDF Saat Ini'}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}

            {tool.id === 'redact' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Klik & tarik pada halaman untuk menandai area sensor permanen ({redactBoxes.length} kotak).
                  </p>
                  <div className="flex items-center gap-2 text-xs">
                    <span>Halaman:</span>
                    <button
                      onClick={() => setRedactPage((p) => Math.max(0, p - 1))}
                      className="rounded border bg-white px-2 py-1"
                    >
                      Prev
                    </button>
                    <span className="font-semibold">{redactPage + 1}</span>
                    <button
                      onClick={() => setRedactPage((p) => p + 1)}
                      className="rounded border bg-white px-2 py-1"
                    >
                      Next
                    </button>
                    <button
                      onClick={() => setRedactBoxes([])}
                      className="rounded bg-red-50 px-2 py-1 text-red-600"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                {redactPreviewUrl && (
                  <div
                    className="relative mx-auto max-w-md cursor-crosshair select-none overflow-hidden rounded-lg border border-slate-300 bg-white"
                    onPointerDown={(e) => {
                      const r = e.currentTarget.getBoundingClientRect()
                      const pt = {
                        x: ((e.clientX - r.left) / r.width) * 100,
                        y: ((e.clientY - r.top) / r.height) * 100,
                      }
                      setDragStart(pt)
                      setDragCurr(pt)
                    }}
                    onPointerMove={(e) => {
                      if (!dragStart) return
                      const r = e.currentTarget.getBoundingClientRect()
                      setDragCurr({
                        x: ((e.clientX - r.left) / r.width) * 100,
                        y: ((e.clientY - r.top) / r.height) * 100,
                      })
                    }}
                    onPointerUp={() => {
                      if (dragStart && dragCurr) {
                        const xPct = Math.min(dragStart.x, dragCurr.x)
                        const yPct = Math.min(dragStart.y, dragCurr.y)
                        const wPct = Math.abs(dragCurr.x - dragStart.x)
                        const hPct = Math.abs(dragCurr.y - dragStart.y)
                        if (wPct > 1 && hPct > 1) {
                          setRedactBoxes((prev) => [
                            ...prev,
                            { pageIndex: redactPage, xPct, yPct, wPct, hPct },
                          ])
                        }
                      }
                      setDragStart(null)
                      setDragCurr(null)
                    }}
                  >
                    <img src={redactPreviewUrl} alt="Pratinjau Redact" className="block w-full" draggable={false} />
                    {redactBoxes
                      .filter((b) => b.pageIndex === redactPage)
                      .map((b, i) => (
                        <div
                          key={i}
                          style={{
                            left: `${b.xPct}%`,
                            top: `${b.yPct}%`,
                            width: `${b.wPct}%`,
                            height: `${b.hPct}%`,
                          }}
                          className="absolute bg-black/90"
                        />
                      ))}
                    {dragStart && dragCurr && (
                      <div
                        style={{
                          left: `${Math.min(dragStart.x, dragCurr.x)}%`,
                          top: `${Math.min(dragStart.y, dragCurr.y)}%`,
                          width: `${Math.abs(dragCurr.x - dragStart.x)}%`,
                          height: `${Math.abs(dragCurr.y - dragStart.y)}%`,
                        }}
                        className="absolute border-2 border-red-500 bg-black/50"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {tool.id === 'compress' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600">Level Kompresi</label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      ['low', 'Ringan (Lossless)', 'Teks tetap bisa diseleksi, optimasi struktur'],
                      ['medium', 'Rekomendasi', 'Keseimbangan kualitas & ukuran file'],
                      ['high', 'Ekstrem', 'Ukuran sekecil mungkin, resolusi lebih rendah'],
                    ] as const
                  ).map(([val, title, desc]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCompressLevel(val)}
                      className={`rounded-xl border p-3 text-left transition ${
                        compressLevel === val
                          ? 'border-red-500 bg-red-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900">{title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'ocr' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Bahasa Dokumen (Tesseract)</label>
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value as 'ind' | 'eng' | 'eng+ind')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ind">Bahasa Indonesia</option>
                  <option value="eng">English</option>
                  <option value="eng+ind">Indonesia + English</option>
                </select>
              </div>
            )}

            {tool.id === 'metadata' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Metadata PDF</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMeta({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' })
                    }
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Bersihkan Semua
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ['title', 'Judul (Title)'],
                      ['author', 'Penulis (Author)'],
                      ['subject', 'Subjek (Subject)'],
                      ['keywords', 'Kata Kunci (pisahkan koma)'],
                      ['creator', 'Creator'],
                      ['producer', 'Producer'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">{label}</label>
                      <input
                        type="text"
                        value={meta[key]}
                        onChange={(e) => setMeta((prev) => ({ ...prev, [key]: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'nup' && (
              <div className="flex gap-3">
                {([2, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNupCount(n)}
                    className={`flex-1 rounded-xl border p-3 text-left transition ${
                      nupCount === n
                        ? 'border-red-500 bg-red-50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">{n}-in-1 per Lembar A4</p>
                    <p className="text-xs text-slate-500">
                      {n === 2 ? 'A4 Landscape (2 halaman berdampingan)' : 'A4 Portrait (grid 2x2 halaman)'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {tool.id === 'header-footer' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Teks Header (Atas)</label>
                  <input
                    type="text"
                    value={hfHeader}
                    onChange={(e) => setHfHeader(e.target.value)}
                    placeholder="Kosongkan jika tidak perlu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Teks Footer (Bawah)</label>
                  <input
                    type="text"
                    value={hfFooter}
                    onChange={(e) => setHfFooter(e.target.value)}
                    placeholder="Kosongkan jika tidak perlu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Perataan</label>
                  <select
                    value={hfAlign}
                    onChange={(e) => setHfAlign(e.target.value as 'left' | 'center' | 'right')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="left">Kiri</option>
                    <option value="center">Tengah</option>
                    <option value="right">Kanan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran Font</label>
                  <input
                    type="number"
                    min={7}
                    max={24}
                    value={hfSize}
                    onChange={(e) => setHfSize(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {tool.id === 'annotate' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Teks Anotasi</label>
                  <input
                    type="text"
                    value={annText}
                    onChange={(e) => setAnnText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Halaman</label>
                  <input
                    type="number"
                    min={1}
                    value={annPage}
                    onChange={(e) => setAnnPage(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Posisi X (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={annX}
                    onChange={(e) => setAnnX(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Posisi Y (%)</label>
                  <input
                    type="number"
                    min={5}
                    max={95}
                    value={annY}
                    onChange={(e) => setAnnY(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran Font</label>
                  <input
                    type="number"
                    min={8}
                    max={72}
                    value={annSize}
                    onChange={(e) => setAnnSize(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Warna</label>
                  <input
                    type="color"
                    value={annColor}
                    onChange={(e) => setAnnColor(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 bg-white"
                  />
                </div>
              </div>
            )}

            {tool.id === 'resize' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ukuran Kertas</label>
                  <select
                    value={resizeTarget}
                    onChange={(e) => setResizeTarget(e.target.value as 'a4' | 'letter' | 'legal')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="letter">Letter (216 × 279 mm)</option>
                    <option value="legal">Legal (216 × 356 mm)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Orientasi</label>
                  <select
                    value={resizeOrient}
                    onChange={(e) => setResizeOrient(e.target.value as 'portrait' | 'landscape')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="portrait">Portrait (Tegak)</option>
                    <option value="landscape">Landscape (Mendatar)</option>
                  </select>
                </div>
              </div>
            )}

            {tool.id === 'margins' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Atas (pt)', marginTop, setMarginTop],
                  ['Kanan (pt)', marginRight, setMarginRight],
                  ['Bawah (pt)', marginBottom, setMarginBottom],
                  ['Kiri (pt)', marginLeft, setMarginLeft],
                ].map(([label, val, setter]) => (
                  <div key={label as string}>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      {label as string}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={val as number}
                      onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Progress & Messages */}
        {busy && (
          <div className="mt-5 rounded-xl bg-slate-100 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Loader2 className="h-4 w-4 animate-spin text-red-600" />
              <span>{statusText || 'Memproses...'}</span>
              {progress > 0 && <span className="ml-auto font-bold">{progress}%</span>}
            </div>
            {progress > 0 && (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-red-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {resultInfo && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{resultInfo}</span>
          </div>
        )}

        {/* OCR Output */}
        {ocrText && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Hasil Teks OCR</span>
              <div className="flex gap-2">
                <button
                  onClick={() => navigator.clipboard.writeText(ocrText)}
                  className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin
                </button>
                <button
                  onClick={() =>
                    downloadBytes(
                      new TextEncoder().encode(ocrText),
                      `${stripExt(files[0]?.name || 'ocr')}_ocr.txt`,
                      'text/plain;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .txt
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={ocrText}
              rows={10}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
            />
          </div>
        )}

        {/* Markdown / HTML Editor (works without file upload too) */}
        {tool.id === 'md-to-pdf' && (
          <div className="mt-5">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tulis / Tempel Markdown atau HTML
            </label>
            <textarea
              value={mdInput}
              onChange={(e) => setMdInput(e.target.value)}
              rows={10}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
            />
          </div>
        )}

        {/* Compare PDF Diff Viewer */}
        {compareDiffs.length > 0 && (
          <div className="mt-4 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
            {compareDiffs.map((d, i) => (
              <div
                key={i}
                className={`rounded px-2 py-0.5 ${
                  d.type === 'added'
                    ? 'bg-emerald-100 text-emerald-900'
                    : d.type === 'removed'
                      ? 'bg-red-100 text-red-900 line-through'
                      : 'text-slate-600'
                }`}
              >
                {d.type === 'added' ? '+ ' : d.type === 'removed' ? '- ' : '  '}
                {d.text}
              </div>
            ))}
          </div>
        )}

        {/* Action Button */}
        {(files.length > 0 || tool.id === 'md-to-pdf') && (
          <div className="mt-5">
            <button
              disabled={busy}
              onClick={handleProcess}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Proses {tool.name}
            </button>
          </div>
        )}

        {files.length === 0 && tool.id !== 'md-to-pdf' && (
          <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            Pilih file di panel sebelah kiri untuk menampilkan opsi & tombol proses.
          </p>
        )}
          </div>
        </div>
      </div>
    </div>
  )
}
