<div align="center">

# offPDF

### 100% Offline Browser PDF Suite — Zero Upload, Zero Server, Full Privacy

[![PWA Ready](https://img.shields.io/badge/PWA-100%25%20Offline-16a34a?style=for-the-badge&logo=pwa&logoColor=white)](#offline-pwa)
[![Vite](https://img.shields.io/badge/Vite-8.x-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-19-087ea4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.x-06b6d4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

**offPDF** adalah alternatif **iLovePDF** yang berjalan **sepenuhnya secara lokal di browser**.  
Tidak ada file yang pernah diunggah ke server — semua pemrosesan dokumen, kompresi, enkripsi, OCR, hingga konversi Office dilakukan langsung di perangkatmu.

</div>

---

## Fitur Lengkap (20 Alat PDF Offline)

| Kategori | Fitur | Deskripsi |
| :--- | :--- | :--- |
| **Atur PDF** | **Merge PDF** | Gabungkan beberapa file PDF menjadi satu dokumen sesuai urutan pilihan. |
| | **Split PDF** | Pisahkan halaman berdasarkan rentang tertentu atau ekstrak semua halaman ke ZIP. |
| | **Organize PDF** | Urutkan ulang, putar, atau hapus halaman secara visual melalui thumbnail. |
| | **Rotate PDF** | Putar seluruh atau sebagian halaman 90°, 180°, atau 270°. |
| **Konversi** | **JPG to PDF** | Ubah satu atau banyak gambar JPG/PNG menjadi PDF (A4, Letter, atau Fit). |
| | **PDF to JPG** | Render halaman PDF menjadi JPG/PNG berkualitas tinggi (otomatis ZIP untuk multi-halaman). |
| | **Word to PDF** | Konversi dokumen Word (`.docx`) ke PDF secara lokal. |
| | **Excel to PDF** | Konversi spreadsheet Excel (`.xlsx`/`.xls`) menjadi tabel PDF rapi per sheet. |
| | **PDF to Word** | Ekstrak teks PDF menjadi dokumen Word (`.docx`) yang dapat diedit. |
| | **PDF to Excel** | Ekstrak baris & kolom teks PDF ke spreadsheet Excel (`.xlsx`). |
| | **PDF to PowerPoint** | Ubah setiap halaman PDF menjadi slide PowerPoint (`.pptx`) 16:9. |
| **Edit & Keamanan** | **Page Numbers** | Tambahkan nomor halaman otomatis (`1 / N` atau `1, 2, 3...`). |
| | **Watermark** | Tambahkan watermark teks dengan kontrol opasitas, sudut, ukuran, dan warna. |
| | **Crop PDF** | Potong margin atas, bawah, kiri, dan kanan pada seluruh halaman. |
| | **Sign PDF** | Gambar tanda tangan langsung di kanvas dan tempelkan ke halaman pilihan. |
| | **Protect PDF** | Kunci file PDF dengan enkripsi password langsung di browser. |
| | **Unlock PDF** | Hapus proteksi password dari PDF yang kamu ketahui kata sandinya. |
| | **Redact PDF** | Sensor & hitamkan area sensitif secara permanen agar teks tidak dapat disalin. |
| **Special Tool** | **Compress PDF** | *Smart Vector-Preserving Compression* — kompresi gambar JPEG/FlateDecode tanpa memburamkan teks vektor, plus fallback High-DPI. |
| | **OCR PDF** | Ekstrak teks dari PDF hasil scan menggunakan Tesseract WASM (Bahasa Indonesia & Inggris). |

---

## Arsitektur & Teknologi

- **Frontend:** React + TypeScript + Tailwind CSS v4 + Lucide Icons
- **Core PDF Engine:** `@cantoo/pdf-lib` (manipulasi & enkripsi/dekripsi PDF), `pdfjs-dist` (rendering & ekstraksi teks lokal), `fflate` (ZIP super cepat)
- **Lazy-Loaded Modules:** Modul berat (`Compress PDF`, `OCR PDF`, dan konversi `Word/Excel/PowerPoint`) menggunakan *dynamic `import()`* sehingga halaman utama tetap ringan dan cepat dibuka.
- **Offline PWA:** `vite-plugin-pwa` (Workbox) melakukan *pre-cache* seluruh aset aplikasi termasuk `pdf.worker.min.mjs`, sehingga tetap berfungsi penuh saat koneksi internet mati.

---

## Cara Menjalankan

### Prasyarat
- Node.js `>= 18`
- npm `>= 9`

### Instalasi & Development
```bash
git clone https://github.com/oktavianrizalm/offpdf.git
cd offpdf
npm install
npm run dev
```

### Build Production & Uji Mode Full Offline (PWA)
```bash
npm run build
npm run preview
```
Buka URL lokal di browser, lalu matikan koneksi internet (atau aktifkan **Offline** di DevTools → Network). Seluruh alat PDF akan tetap berjalan normal.

---

## Struktur Proyek

```text
offPDF/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── FileDropzone.tsx      # Komponen drag & drop file lokal
│   │   └── ToolWorkspace.tsx     # Workspace interaktif untuk seluruh 20 alat
│   ├── engines/
│   │   ├── corePdf.ts            # Engine inti (Merge, Split, Organize, Sign, Protect, Redact, dll.)
│   │   ├── pdfjs.ts              # Wrapper PDF.js offline (thumbnail & render canvas)
│   │   ├── lazyCompress.ts       # Smart Vector-Preserving Compress PDF
│   │   ├── lazyOcr.ts            # OCR PDF berbasis Tesseract.js WASM
│   │   └── lazyOffice.ts         # Konversi DOCX, XLSX, PPTX <-> PDF
│   ├── tools/
│   │   └── catalog.ts            # Katalog & konfigurasi 20 alat
│   ├── utils/
│   │   └── file.ts               # Helper baca & unduh file lokal
│   └── App.tsx                   # Halaman utama, pencarian, & filter kategori
└── vite.config.ts                # Konfigurasi Vite + Tailwind + VitePWA
```

---

<div align="center">
Dibuat untuk privasi penuh — dokumenmu tetap milikmu, 100% di perangkatmu.
</div>
