import React, { useEffect, useState } from 'react'
import {
  Combine,
  Crop,
  EyeOff,
  FileCode2,
  FileDiff,
  FileImage,
  FileKey2,
  FileSpreadsheet,
  FileText,
  FileType,
  Grid2x2,
  Hash,
  Image as ImageIcon,
  Images,
  Info,
  Layers,
  Lock,
  Minimize2,
  PanelTop,
  PenTool,
  Presentation,
  RotateCw,
  ScanText,
  Scissors,
  Search,
  Stamp,
  Type,
  Unlock,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { TOOLS, type ToolCategory, type ToolDef, type ToolId } from './tools/catalog'
import { ToolWorkspace } from './components/ToolWorkspace'

const ICONS: Record<ToolId, React.ReactNode> = {
  merge: <Combine className="h-6 w-6" />,
  split: <Scissors className="h-6 w-6" />,
  organize: <Layers className="h-6 w-6" />,
  rotate: <RotateCw className="h-6 w-6" />,
  'jpg-to-pdf': <ImageIcon className="h-6 w-6" />,
  'pdf-to-jpg': <FileImage className="h-6 w-6" />,
  'page-numbers': <Hash className="h-6 w-6" />,
  watermark: <Stamp className="h-6 w-6" />,
  crop: <Crop className="h-6 w-6" />,
  sign: <PenTool className="h-6 w-6" />,
  protect: <Lock className="h-6 w-6" />,
  unlock: <Unlock className="h-6 w-6" />,
  redact: <EyeOff className="h-6 w-6" />,
  compress: <Minimize2 className="h-6 w-6" />,
  ocr: <ScanText className="h-6 w-6" />,
  'docx-to-pdf': <FileText className="h-6 w-6" />,
  'xlsx-to-pdf': <FileSpreadsheet className="h-6 w-6" />,
  'pdf-to-docx': <FileText className="h-6 w-6" />,
  'pdf-to-xlsx': <FileSpreadsheet className="h-6 w-6" />,
  'pdf-to-pptx': <Presentation className="h-6 w-6" />,
  metadata: <Info className="h-6 w-6" />,
  'extract-images': <Images className="h-6 w-6" />,
  compare: <FileDiff className="h-6 w-6" />,
  'pdf-to-markdown': <FileType className="h-6 w-6" />,
  nup: <Grid2x2 className="h-6 w-6" />,
  'header-footer': <PanelTop className="h-6 w-6" />,
  annotate: <Type className="h-6 w-6" />,
  'md-to-pdf': <FileCode2 className="h-6 w-6" />,
}

const CATEGORIES: ToolCategory[] = [
  'Semua',
  'Atur PDF',
  'Konversi',
  'Edit & Keamanan',
  'Special Tool',
]

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolDef | null>(null)
  const [category, setCategory] = useState<ToolCategory>('Semua')
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const filteredTools = TOOLS.filter((t) => {
    const matchCat = category === 'Semua' || t.category === category
    const q = query.trim().toLowerCase()
    const matchQ =
      !q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    return matchCat && matchQ
  })

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <button
            onClick={() => setActiveTool(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
              <FileKey2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                off<span className="text-red-600">PDF</span>
              </span>
              <p className="text-[11px] font-medium text-slate-500">100% Offline Browser PDF Suite</p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                online ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {online ? 'Online • Siap Offline' : 'Mode Offline Aktif'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {activeTool ? (
          <ToolWorkspace tool={activeTool} onBack={() => setActiveTool(null)} />
        ) : (
          <>
            {/* Hero */}
            <div className="mb-8 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Semua Alat PDF yang Kamu Butuhkan, Full Offline
              </h1>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
                Gabungkan, pisahkan, kompresi, tanda tangani, lindungi, dan sensor PDF langsung di perangkatmu.
              </p>
            </div>

            {/* Search + Category Filter */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      category === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari alat PDF..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-red-400"
                />
              </div>
            </div>

            {/* Tool Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTools.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool)}
                  className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md"
                >
                  <div className="mb-4 flex w-full items-center justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-xs ${tool.color}`}
                    >
                      {ICONS[tool.id]}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-red-600">
                    {tool.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{tool.description}</p>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
