export type ToolId =
  | 'merge'
  | 'split'
  | 'organize'
  | 'rotate'
  | 'jpg-to-pdf'
  | 'pdf-to-jpg'
  | 'page-numbers'
  | 'watermark'
  | 'crop'
  | 'sign'
  | 'protect'
  | 'unlock'
  | 'redact'
  | 'compress'
  | 'ocr'
  | 'docx-to-pdf'
  | 'xlsx-to-pdf'
  | 'pdf-to-docx'
  | 'pdf-to-xlsx'
  | 'pdf-to-pptx'

export type ToolCategory = 'Semua' | 'Atur PDF' | 'Konversi' | 'Edit & Keamanan' | 'Special Tool'

export interface ToolDef {
  id: ToolId
  name: string
  description: string
  category: Exclude<ToolCategory, 'Semua'>
  color: string
  accept: string
  multiple?: boolean
  lazy?: boolean
}

export const TOOLS: ToolDef[] = [
  {
    id: 'merge',
    name: 'Merge PDF',
    description: 'Gabungkan beberapa file PDF menjadi satu dokumen sesuai urutan pilihan.',
    category: 'Atur PDF',
    color: 'bg-red-500',
    accept: '.pdf,application/pdf',
    multiple: true,
  },
  {
    id: 'split',
    name: 'Split PDF',
    description: 'Pisahkan halaman PDF berdasarkan rentang tertentu atau ekstrak semua halaman ke ZIP.',
    category: 'Atur PDF',
    color: 'bg-orange-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'organize',
    name: 'Organize PDF',
    description: 'Urutkan ulang, putar, atau hapus halaman PDF secara visual lewat thumbnail.',
    category: 'Atur PDF',
    color: 'bg-amber-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'rotate',
    name: 'Rotate PDF',
    description: 'Putar seluruh atau sebagian halaman PDF 90°, 180°, atau 270°.',
    category: 'Atur PDF',
    color: 'bg-purple-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'jpg-to-pdf',
    name: 'JPG to PDF',
    description: 'Ubah satu atau banyak gambar JPG/PNG menjadi satu file PDF rapi.',
    category: 'Konversi',
    color: 'bg-yellow-500',
    accept: 'image/jpeg,image/png,.jpg,.jpeg,.png',
    multiple: true,
  },
  {
    id: 'pdf-to-jpg',
    name: 'PDF to JPG',
    description: 'Konversi setiap halaman PDF menjadi gambar JPG atau PNG berkualitas tinggi.',
    category: 'Konversi',
    color: 'bg-emerald-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'docx-to-pdf',
    name: 'Word to PDF',
    description: 'Konversi dokumen Word (.docx) ke PDF secara lokal di browser.',
    category: 'Konversi',
    color: 'bg-blue-600',
    accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    lazy: true,
  },
  {
    id: 'xlsx-to-pdf',
    name: 'Excel to PDF',
    description: 'Konversi spreadsheet Excel (.xlsx/.xls) menjadi tabel PDF rapi.',
    category: 'Konversi',
    color: 'bg-green-600',
    accept: '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    lazy: true,
  },
  {
    id: 'pdf-to-docx',
    name: 'PDF to Word',
    description: 'Ekstrak teks PDF menjadi dokumen Word (.docx) yang bisa diedit.',
    category: 'Konversi',
    color: 'bg-blue-700',
    accept: '.pdf,application/pdf',
    lazy: true,
  },
  {
    id: 'pdf-to-xlsx',
    name: 'PDF to Excel',
    description: 'Ekstrak baris & kolom teks PDF ke spreadsheet Excel (.xlsx).',
    category: 'Konversi',
    color: 'bg-emerald-700',
    accept: '.pdf,application/pdf',
    lazy: true,
  },
  {
    id: 'pdf-to-pptx',
    name: 'PDF to PowerPoint',
    description: 'Ubah setiap halaman PDF menjadi slide PowerPoint (.pptx) rapi.',
    category: 'Konversi',
    color: 'bg-orange-600',
    accept: '.pdf,application/pdf',
    lazy: true,
  },
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    description: 'Tambahkan nomor halaman otomatis dengan posisi dan format pilihan.',
    category: 'Edit & Keamanan',
    color: 'bg-sky-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'watermark',
    name: 'Watermark',
    description: 'Bubuhkan teks watermark dengan kontrol transparansi, sudut, dan warna.',
    category: 'Edit & Keamanan',
    color: 'bg-indigo-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'crop',
    name: 'Crop PDF',
    description: 'Potong margin atas, bawah, kiri, dan kanan pada seluruh halaman PDF.',
    category: 'Edit & Keamanan',
    color: 'bg-teal-500',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'sign',
    name: 'Sign PDF',
    description: 'Gambar tanda tangan langsung di browser dan tempelkan ke halaman PDF.',
    category: 'Edit & Keamanan',
    color: 'bg-blue-600',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'protect',
    name: 'Protect PDF',
    description: 'Kunci file PDF dengan enkripsi password langsung secara lokal.',
    category: 'Edit & Keamanan',
    color: 'bg-slate-700',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'unlock',
    name: 'Unlock PDF',
    description: 'Hapus proteksi password dari PDF yang kamu ketahui kata sandinya.',
    category: 'Edit & Keamanan',
    color: 'bg-cyan-600',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'redact',
    name: 'Redact PDF',
    description: 'Sensor dan hitamkan area sensitif secara permanen agar teks tidak bisa disalin.',
    category: 'Edit & Keamanan',
    color: 'bg-rose-700',
    accept: '.pdf,application/pdf',
  },
  {
    id: 'compress',
    name: 'Compress PDF',
    description: 'Perkecil ukuran file PDF dengan tetap menjaga ketajaman teks.',
    category: 'Special Tool',
    color: 'bg-green-600',
    accept: '.pdf,application/pdf',
    lazy: true,
  },
  {
    id: 'ocr',
    name: 'OCR PDF',
    description: 'Ekstrak teks dari PDF hasil scan dengan engine OCR lokal.',
    category: 'Special Tool',
    color: 'bg-violet-600',
    accept: '.pdf,application/pdf',
    lazy: true,
  },
]
