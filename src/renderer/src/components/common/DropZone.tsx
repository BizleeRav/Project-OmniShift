import { useState, type DragEvent } from 'react'
import { UploadCloud } from 'lucide-react'
import type { InspectedFile } from '@shared/types'
import { useTranslation } from '@renderer/i18n/useTranslation'

interface DropZoneProps {
  title?: string
  subtitle?: string
  filters?: Array<{ name: string; extensions: string[] }>
  multiple?: boolean
  compact?: boolean
  onFilesSelected: (files: InspectedFile[]) => void
}

export function DropZone({
  title,
  subtitle,
  filters,
  multiple = true,
  compact = false,
  onFilesSelected
}: DropZoneProps) {
  const { t } = useTranslation()
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)

  const handlePaths = async (paths: string[]) => {
    const clean = paths.filter(Boolean)
    if (clean.length === 0) return
    setBusy(true)
    try {
      const inspected = await window.omnishift.inspectFiles(clean)
      if (inspected.length > 0) {
        onFilesSelected(inspected)
      }
    } finally {
      setBusy(false)
    }
  }

  const onDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
    const dropped = Array.from(e.dataTransfer.files)
    const paths = dropped
      .map((file) => window.omnishift.getPathForFile(file))
      .filter((p): p is string => Boolean(p))
    await handlePaths(multiple ? paths : paths.slice(0, 1))
  }

  const onBrowse = async () => {
    const paths = await window.omnishift.openFilesDialog({ filters, multi: multiple })
    await handlePaths(paths)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onBrowse}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          void onBrowse()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!dragging) setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setDragging(false)
      }}
      onDrop={onDrop}
      className={`group rounded-xl border border-dashed transition-all duration-150 cursor-pointer flex flex-col items-center justify-center text-center ${
        compact ? 'px-5 py-6' : 'px-6 py-10'
      } ${
        dragging
          ? 'border-blue-400 bg-blue-500/10'
          : 'border-white/[0.14] bg-[#151922] hover:border-white/[0.24] hover:bg-[#181D28]'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-colors ${
          dragging
            ? 'bg-blue-500/20 text-blue-300'
            : 'bg-white/[0.05] text-slate-300 group-hover:text-blue-400 group-hover:bg-blue-500/10'
        }`}
      >
        <UploadCloud className="w-5 h-5" />
      </div>

      <p className="text-[13.5px] font-medium text-slate-100">
        {busy ? 'Inspecting files...' : (title ?? t.common.dropzoneTitle)}
      </p>
      <p className="text-[12px] text-slate-400 mt-1 max-w-md">
        {subtitle ?? t.common.dropzoneHint}
      </p>
    </div>
  )
}

