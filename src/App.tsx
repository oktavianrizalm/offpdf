import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Clock,
  Combine,
  Command,
  Crop,
  EyeOff,
  FileCode2,
  FileDiff,
  FileImage,
  FileKey2,
  FileType,
  FolderKanban,
  Grid2x2,
  Hash,
  Image as ImageIcon,
  Images,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  PanelTop,
  PenTool,
  RefreshCw,
  RotateCw,
  Scaling,
  ScanText,
  Scissors,
  Search,
  Shield,
  Sparkles,
  Stamp,
  Star,
  Sun,
  Type,
  Unlock,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { TOOLS, type ToolCategory, type ToolDef, type ToolId } from './tools/catalog'
import { ToolWorkspace } from './components/ToolWorkspace'

const ICONS: Record<ToolId, React.ReactNode> = {
  merge: <Combine className="h-5 w-5" />,
  split: <Scissors className="h-5 w-5" />,
  organize: <Layers className="h-5 w-5" />,
  rotate: <RotateCw className="h-5 w-5" />,
  'jpg-to-pdf': <ImageIcon className="h-5 w-5" />,
  'pdf-to-jpg': <FileImage className="h-5 w-5" />,
  'page-numbers': <Hash className="h-5 w-5" />,
  watermark: <Stamp className="h-5 w-5" />,
  crop: <Crop className="h-5 w-5" />,
  sign: <PenTool className="h-5 w-5" />,
  protect: <Lock className="h-5 w-5" />,
  unlock: <Unlock className="h-5 w-5" />,
  redact: <EyeOff className="h-5 w-5" />,
  compress: <Minimize2 className="h-5 w-5" />,
  ocr: <ScanText className="h-5 w-5" />,
  metadata: <Info className="h-5 w-5" />,
  'extract-images': <Images className="h-5 w-5" />,
  compare: <FileDiff className="h-5 w-5" />,
  'pdf-to-markdown': <FileType className="h-5 w-5" />,
  nup: <Grid2x2 className="h-5 w-5" />,
  'header-footer': <PanelTop className="h-5 w-5" />,
  annotate: <Type className="h-5 w-5" />,
  'md-to-pdf': <FileCode2 className="h-5 w-5" />,
  resize: <Scaling className="h-5 w-5" />,
  margins: <Maximize2 className="h-5 w-5" />,
}

type NavTab = ToolCategory | 'Favorit' | 'Baru Dipakai'

const CATEGORY_META: { id: Exclude<ToolCategory, 'Semua'>; icon: React.ReactNode }[] = [
  { id: 'Atur PDF', icon: <FolderKanban className="h-4 w-4" /> },
  { id: 'Konversi', icon: <RefreshCw className="h-4 w-4" /> },
  { id: 'Edit & Keamanan', icon: <Shield className="h-4 w-4" /> },
  { id: 'Special Tool', icon: <Sparkles className="h-4 w-4" /> },
]

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolDef | null>(() => {
    if (typeof window === 'undefined') return null
    const hashId = window.location.hash.replace(/^#/, '')
    return TOOLS.find((t) => t.id === hashId) || null
  })
  const [navTab, setNavTab] = useState<NavTab>('Semua')
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [favorites, setFavorites] = useState<ToolId[]>(() => loadJson<ToolId[]>('offpdf:favorites', []))
  const [recentIds, setRecentIds] = useState<ToolId[]>(() => loadJson<ToolId[]>('offpdf:recent', []))
  const [darkMode, setDarkMode] = useState<boolean>(() => loadJson<boolean>('offpdf:dark', false))

  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const [cmdIndex, setCmdIndex] = useState(0)
  const cmdInputRef = useRef<HTMLInputElement>(null)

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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('offpdf:dark', JSON.stringify(darkMode))
  }, [darkMode])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
        setCmdQuery('')
        setCmdIndex(0)
      } else if (e.key === 'Escape') {
        setCmdOpen(false)
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (cmdOpen) setTimeout(() => cmdInputRef.current?.focus(), 20)
  }, [cmdOpen])

  const openTool = (tool: ToolDef) => {
    setActiveTool(tool)
    window.history.replaceState(null, '', `#${tool.id}`)
    setCmdOpen(false)
    setMobileMenuOpen(false)
    setRecentIds((prev) => {
      const next = [tool.id, ...prev.filter((id) => id !== tool.id)].slice(0, 8)
      localStorage.setItem('offpdf:recent', JSON.stringify(next))
      return next
    })
  }

  const closeTool = () => {
    setActiveTool(null)
    window.history.replaceState(null, '', window.location.pathname)
  }

  const toggleFavorite = (e: React.MouseEvent, id: ToolId) => {
    e.stopPropagation()
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      localStorage.setItem('offpdf:favorites', JSON.stringify(next))
      return next
    })
  }

  const selectNav = (tab: NavTab) => {
    setNavTab(tab)
    closeTool()
    setMobileMenuOpen(false)
  }

  const filteredTools = useMemo(() => {
    const base =
      navTab === 'Baru Dipakai'
        ? recentIds
            .map((id) => TOOLS.find((t) => t.id === id))
            .filter((t): t is ToolDef => Boolean(t))
        : TOOLS.filter((t) => {
            if (navTab === 'Semua') return true
            if (navTab === 'Favorit') return favorites.includes(t.id)
            return t.category === navTab
          })

    const q = query.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    )
  }, [navTab, favorites, recentIds, query])

  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase()
    if (!q) return TOOLS.slice(0, 8)
    return TOOLS.filter(
      (t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    ).slice(0, 8)
  }, [cmdQuery])

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <button
          onClick={() => selectNav('Semua')}
          className="mb-5 flex w-full items-center gap-2.5 rounded-xl px-1 py-1 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
            <FileKey2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              off<span className="text-red-600">PDF</span>
            </span>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              25 Alat PDF Offline
            </p>
          </div>
        </button>

        {/* Quick Search Trigger */}
        <button
          onClick={() => {
            setCmdOpen(true)
            setCmdQuery('')
            setCmdIndex(0)
            setMobileMenuOpen(false)
          }}
          className="mb-5 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-3.5 w-3.5" /> Cari cepat...
          </span>
          <kbd className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700">
            <Command className="h-2.5 w-2.5" />K
          </kbd>
        </button>

        {/* Primary Nav */}
        <div className="space-y-1">
          {(
            [
              ['Semua', <LayoutGrid className="h-4 w-4" />, TOOLS.length],
              ['Favorit', <Star className="h-4 w-4" />, favorites.length],
              ['Baru Dipakai', <Clock className="h-4 w-4" />, recentIds.length],
            ] as const
          ).map(([tab, icon, count]) => {
            const active = !activeTool && navTab === tab
            return (
              <button
                key={tab}
                onClick={() => selectNav(tab)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {icon}
                  {tab}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Categories */}
        <p className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Kategori
        </p>
        <div className="space-y-1">
          {CATEGORY_META.map((cat) => {
            const count = TOOLS.filter((t) => t.category === cat.id).length
            const active = !activeTool && navTab === cat.id
            return (
              <button
                key={cat.id}
                onClick={() => selectNav(cat.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {cat.icon}
                  {cat.id}
                </span>
                <span className="text-[11px] font-medium text-slate-400">{count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Bottom Status & Theme */}
      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
            online
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
          }`}
        >
          {online ? <Wifi className="h-3.5 w-3.5 shrink-0" /> : <WifiOff className="h-3.5 w-3.5 shrink-0" />}
          <span>{online ? 'Online • Siap Offline' : 'Mode Offline Aktif'}</span>
        </div>

        <button
          onClick={() => setDarkMode((d) => !d)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span className="inline-flex items-center gap-2">
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-500" />}
            {darkMode ? 'Mode Terang' : 'Mode Gelap'}
          </span>
          <span className="text-[10px] text-slate-400">{darkMode ? 'ON' : 'OFF'}</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-64 bg-white shadow-xl dark:bg-slate-900"
          >
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Topbar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button onClick={() => selectNav('Semua')} className="text-base font-extrabold">
              off<span className="text-red-600">PDF</span>
            </button>
          </div>
          <button
            onClick={() => {
              setCmdOpen(true)
              setCmdQuery('')
              setCmdIndex(0)
            }}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            <Search className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTool ? (
            <ToolWorkspace tool={activeTool} onBack={closeTool} />
          ) : (
            <>
              {/* Compact Directory Header */}
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {navTab === 'Semua' ? 'Semua Alat PDF' : navTab}
                  </h1>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                    Menampilkan {filteredTools.length} alat • 100% diproses lokal di browser tanpa upload.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter alat di halaman ini..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-red-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Compact High-Density Bento Tool Grid */}
              {filteredTools.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    {navTab === 'Favorit'
                      ? 'Belum ada alat favorit. Klik ikon bintang di kartu alat untuk menyimpannya.'
                      : navTab === 'Baru Dipakai'
                        ? 'Belum ada riwayat alat yang dibuka.'
                        : 'Tidak ada alat yang cocok dengan pencarianmu.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredTools.map((tool) => {
                    const isFav = favorites.includes(tool.id)
                    return (
                      <div
                        key={tool.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openTool(tool)}
                        onKeyDown={(e) => e.key === 'Enter' && openTool(tool)}
                        className="group relative flex cursor-pointer items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-red-500/60"
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${tool.color}`}
                        >
                          {ICONS[tool.id]}
                        </div>
                        <div className="min-w-0 flex-1 pr-6">
                          <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-red-600 dark:text-white dark:group-hover:text-red-400">
                            {tool.name}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {tool.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(e, tool.id)}
                          title={isFav ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
                          className={`absolute right-3 top-3 rounded-lg p-1.5 transition ${
                            isFav
                              ? 'text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800'
                              : 'text-slate-300 opacity-0 hover:bg-slate-100 hover:text-amber-400 group-hover:opacity-100 dark:text-slate-600 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Command Palette Modal (Ctrl+K) */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-20 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={(e) => {
                  setCmdQuery(e.target.value)
                  setCmdIndex(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setCmdIndex((i) => Math.min(cmdMatches.length - 1, i + 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setCmdIndex((i) => Math.max(0, i - 1))
                  } else if (e.key === 'Enter' && cmdMatches[cmdIndex]) {
                    openTool(cmdMatches[cmdIndex])
                  }
                }}
                placeholder="Ketik nama alat PDF (mis. Merge, Compress, Resize)..."
                className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
              />
              <button
                onClick={() => setCmdOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {cmdMatches.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">Alat tidak ditemukan.</p>
              ) : (
                cmdMatches.map((t, idx) => (
                  <button
                    key={t.id}
                    onClick={() => openTool(t)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      idx === cmdIndex
                        ? 'bg-red-50 text-red-700 dark:bg-slate-800 dark:text-white'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${t.color}`}
                    >
                      {ICONS[t.id]}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{t.name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {t.description}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
