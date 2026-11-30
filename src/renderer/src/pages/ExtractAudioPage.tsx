import { useState } from 'react'
import { AudioLines, Play, Scissors } from 'lucide-react'
import { VIDEO_EXTENSIONS, formatDuration } from '@shared/formats'
import type { AudioOptions, ExtractAudioOptions } from '@shared/types'
import { AudioOptionsPanel } from '@renderer/components/common/AudioOptionsPanel'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

function parseTimeInput(raw: string): number | undefined {
  const cleaned = raw.trim()
  if (!cleaned) return undefined
  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    return Math.max(0, Number(cleaned))
  }
  const parts = cleaned.split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return undefined
}

export function ExtractAudioPage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles['extract-audio'])
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs['extract-audio'])
  const settings = useAppStore((s) => s.settings)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const [audioOptions, setAudioOptions] = useState<AudioOptions>({
    format: 'mp3',
    bitrate: '192k',
    sampleRate: '48000',
    channels: 'original'
  })

  const [trimEnabled, setTrimEnabled] = useState(false)
  const [startInput, setStartInput] = useState('00:00')
  const [endInput, setEndInput] = useState('')

  const firstDuration = files[0]?.media?.duration

  const handleExtract = async () => {
    if (files.length === 0) return
    const outputDir =
      toolOutputDir ||
      (settings.outputMode === 'custom' && settings.customOutputDir
        ? settings.customOutputDir
        : files[0].directory)

    const options: ExtractAudioOptions = {
      ...audioOptions,
      trimEnabled,
      startTimeSec: parseTimeInput(startInput) ?? 0,
      endTimeSec: parseTimeInput(endInput)
    }

    await window.omnishift.enqueueJobs({
      tool: 'extract-audio',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options
    })
    setQueueDrawerOpen(true)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
          <AudioLines className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.extract.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.extract.subtitle}</p>
        </div>
      </div>

      <DropZone
        compact={files.length > 0}
        filters={[{ name: 'Video Files', extensions: VIDEO_EXTENSIONS }]}
        onFilesSelected={(selected) => addFilesToTool('extract-audio', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('extract-audio')}
              className="text-slate-400 hover:text-rose-400 transition-colors"
            >
              {t.common.clearList}
            </button>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {files.map((file) => (
              <FileListCard
                key={file.path}
                file={file}
                onRemove={(p) => removeFileFromTool('extract-audio', p)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-4">
        <AudioOptionsPanel options={audioOptions} onChange={setAudioOptions} />

        {/* Trim Section */}
        <div className="pt-3 border-t border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={trimEnabled}
                onChange={(e) => setTrimEnabled(e.target.checked)}
                className="rounded accent-blue-500"
              />
              <Scissors className="w-3.5 h-3.5 text-indigo-400" />
              <span>{t.extract.enableTrim}</span>
            </label>

            {firstDuration && (
              <span className="text-[11.5px] text-slate-400 tabular-nums">
                {t.extract.durationLabel}: {formatDuration(firstDuration)}
              </span>
            )}
          </div>

          {trimEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-[12px] font-medium text-slate-300">
                  {t.extract.startTime}
                </span>
                <input
                  type="text"
                  value={startInput}
                  placeholder="00:00"
                  onChange={(e) => setStartInput(e.target.value)}
                  className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 tabular-nums focus:outline-none focus:border-blue-500"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-[12px] font-medium text-slate-300">{t.extract.endTime}</span>
                <input
                  type="text"
                  value={endInput}
                  placeholder={firstDuration ? formatDuration(firstDuration) : '01:30'}
                  onChange={(e) => setEndInput(e.target.value)}
                  className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 tabular-nums focus:outline-none focus:border-blue-500"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <OutputFolderBar tool="extract-audio" fallbackSourceDir={files[0]?.directory} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={files.length === 0}
          onClick={handleExtract}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-[13.5px] font-medium text-white transition-colors"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>
            {t.common.startExtract} ({files.length})
          </span>
        </button>
      </div>
    </div>
  )
}

