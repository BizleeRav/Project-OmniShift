import { useState } from 'react'
import { Film, Play, Sparkles } from 'lucide-react'
import { VIDEO_EXTENSIONS } from '@shared/formats'
import type { VideoOptions } from '@shared/types'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function VideoConverterPage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles.video)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs.video)
  const settings = useAppStore((s) => s.settings)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const [options, setOptions] = useState<VideoOptions>({
    format: 'mp4',
    codec: 'h264',
    resolution: 'original',
    qualityPreset: 'balanced',
    audioBitrate: '192k'
  })

  const applyPreset = (preset: 'balanced' | 'compact' | 'high' | 'remux') => {
    if (preset === 'balanced') {
      setOptions({
        format: 'mp4',
        codec: 'h264',
        resolution: '1920x1080',
        qualityPreset: 'balanced',
        audioBitrate: '192k'
      })
    } else if (preset === 'compact') {
      setOptions({
        format: 'mp4',
        codec: 'h264',
        resolution: '1280x720',
        qualityPreset: 'compact',
        audioBitrate: '128k'
      })
    } else if (preset === 'high') {
      setOptions({
        format: 'mkv',
        codec: 'h265',
        resolution: 'original',
        qualityPreset: 'high',
        audioBitrate: '256k'
      })
    } else {
      setOptions({
        format: 'mp4',
        codec: 'copy',
        resolution: 'original',
        qualityPreset: 'balanced',
        audioBitrate: 'copy'
      })
    }
  }

  const handleConvert = async () => {
    if (files.length === 0) return
    const outputDir =
      toolOutputDir ||
      (settings.outputMode === 'custom' && settings.customOutputDir
        ? settings.customOutputDir
        : files[0].directory)

    await window.omnishift.enqueueJobs({
      tool: 'video',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options
    })
    setQueueDrawerOpen(true)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[19px] font-semibold text-white">{t.video.title}</h1>
            <p className="text-[12.5px] text-slate-400">{t.video.subtitle}</p>
          </div>
        </div>
      </div>

      {/* Smart Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5 mr-1">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          {t.common.smartPresets}:
        </span>
        {(
          [
            ['balanced', t.video.presets.balanced],
            ['compact', t.video.presets.compact],
            ['high', t.video.presets.high],
            ['remux', t.video.presets.remux]
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => applyPreset(id)}
            className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[12px] text-slate-200 transition-colors"
          >
            {label}
          </button>
        ))}
      </div>

      <DropZone
        compact={files.length > 0}
        filters={[{ name: 'Video Files', extensions: VIDEO_EXTENSIONS }]}
        onFilesSelected={(selected) => addFilesToTool('video', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('video')}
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
                onRemove={(p) => removeFileFromTool('video', p)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Configuration Grid */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">{t.video.format}</span>
          <select
            value={options.format}
            onChange={(e) => {
              const format = e.target.value as VideoOptions['format']
              setOptions((prev) => ({
                ...prev,
                format,
                codec: format === 'webm' ? 'vp9' : prev.codec === 'vp9' ? 'h264' : prev.codec
              }))
            }}
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="mp4">MP4 (.mp4)</option>
            <option value="mov">QuickTime (.mov)</option>
            <option value="mkv">Matroska (.mkv)</option>
            <option value="avi">AVI (.avi)</option>
            <option value="webm">WebM (.webm)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">{t.video.codec}</span>
          <select
            value={options.codec}
            onChange={(e) =>
              setOptions((prev) => ({ ...prev, codec: e.target.value as VideoOptions['codec'] }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="h264">H.264 / AVC (Universal)</option>
            <option value="h265">H.265 / HEVC (Compact)</option>
            <option value="vp9">VP9 (WebM)</option>
            <option value="copy">Stream Copy (No Re-encode)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">{t.video.resolution}</span>
          <select
            value={options.resolution}
            disabled={options.codec === 'copy'}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                resolution: e.target.value as VideoOptions['resolution']
              }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-blue-500"
          >
            <option value="original">Original Resolution</option>
            <option value="3840x2160">4K UHD (3840×2160)</option>
            <option value="1920x1080">Full HD (1920×1080)</option>
            <option value="1280x720">HD (1280×720)</option>
            <option value="854x480">SD (854×480)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">{t.video.quality}</span>
          <select
            value={options.qualityPreset}
            disabled={options.codec === 'copy'}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                qualityPreset: e.target.value as VideoOptions['qualityPreset']
              }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-blue-500"
          >
            <option value="high">High Quality (CRF 18)</option>
            <option value="balanced">Balanced (CRF 23)</option>
            <option value="compact">Compressed (CRF 28)</option>
            <option value="tiny">Smallest File (CRF 32)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">{t.video.audioTrack}</span>
          <select
            value={options.audioBitrate}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                audioBitrate: e.target.value as VideoOptions['audioBitrate']
              }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="copy">Copy Original Audio</option>
            <option value="256k">256 kbps</option>
            <option value="192k">192 kbps (Recommended)</option>
            <option value="128k">128 kbps</option>
            <option value="mute">Remove Audio (Mute)</option>
          </select>
        </label>
      </div>

      <OutputFolderBar tool="video" fallbackSourceDir={files[0]?.directory} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={files.length === 0}
          onClick={handleConvert}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-[13.5px] font-medium text-white transition-colors"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>
            {t.common.startConvert} ({files.length})
          </span>
        </button>
      </div>
    </div>
  )
}

