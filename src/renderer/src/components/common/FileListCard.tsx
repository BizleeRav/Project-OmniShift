import { FileIcon, Trash2 } from 'lucide-react'
import type { InspectedFile } from '@shared/types'
import { formatBytes, formatDuration } from '@shared/formats'

interface FileListCardProps {
  file: InspectedFile
  onRemove: (path: string) => void
}

export function FileListCard({ file, onRemove }: FileListCardProps) {
  const details: string[] = [formatBytes(file.size)]

  if (file.media?.duration) {
    details.push(formatDuration(file.media.duration))
  }
  if (file.media?.width && file.media?.height) {
    details.push(`${file.media.width}×${file.media.height}`)
  } else if (file.image?.width && file.image?.height) {
    details.push(`${file.image.width}×${file.image.height}`)
  }
  if (file.media?.codec) {
    details.push(file.media.codec.toUpperCase())
  } else if (file.media?.audioCodec) {
    details.push(file.media.audioCodec.toUpperCase())
  }
  if (file.media?.sampleRate) {
    details.push(`${Math.round(file.media.sampleRate / 1000)} kHz`)
  }

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#151922] border border-white/[0.07]">
      <div className="min-w-0 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.06] flex flex-col items-center justify-center shrink-0">
          <FileIcon className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[8.5px] font-bold uppercase text-slate-400 mt-0.5 leading-none">
            {file.ext || 'file'}
          </span>
        </div>

        <div className="min-w-0">
          <div className="text-[13px] font-medium text-slate-100 truncate">{file.name}</div>
          <div className="text-[11.5px] text-slate-400 flex items-center gap-2 flex-wrap tabular-nums">
            {details.map((part, idx) => (
              <span key={`${part}-${idx}`} className="flex items-center gap-2">
                {idx > 0 && <span className="text-slate-600">•</span>}
                <span>{part}</span>
              </span>
            ))}
          </div>
          {file.error && <p className="text-[11px] text-amber-400 mt-0.5">{file.error}</p>}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onRemove(file.path)}
        className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  )
}

