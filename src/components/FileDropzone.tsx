import React, { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'

interface FileDropzoneProps {
  accept: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  label?: string
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  accept,
  multiple = false,
  onFiles,
  label,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return
    onFiles(Array.from(list))
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        handleFiles(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
        dragging
          ? 'border-red-500 bg-red-50'
          : 'border-slate-300 bg-white hover:border-red-400 hover:bg-slate-50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
        <UploadCloud className="h-7 w-7" />
      </div>
      <p className="text-base font-semibold text-slate-800">
        {label || (multiple ? 'Pilih atau tarik beberapa file ke sini' : 'Pilih atau tarik file ke sini')}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        100% diproses lokal di browser — file tidak pernah diunggah ke server.
      </p>
    </div>
  )
}
