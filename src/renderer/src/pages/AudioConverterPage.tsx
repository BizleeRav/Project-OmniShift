import { useState } from 'react'
import { Music, Play, Sparkles } from 'lucide-react'
import { AUDIO_EXTENSIONS } from '@shared/formats'
import type { AudioOptions } from '@shared/types'
import { AudioOptionsPanel } from '@renderer/components/common/AudioOptionsPanel'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function AudioConverterPage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles.audio)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs.audio)
  const settings = useAppStore((s) => s.settings)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const [options, setOptions] = useState<AudioOptions>({
    format: 'mp3',
    bitrate: '192k',
    sampleRate: 'original',
    channels: 'original'
  })

  const applyPreset = (preset: 'podcast' | 'music' | 'lossless' | 'apple') => {
    if (preset === 'podcast') {
      setOptions({ format: 'mp3', bitrate: '128k', sampleRate: '44100', channels: 'mono' })
    } else if (preset === 'music') {
      setOptions({ format: 'mp3', bitrate: '320k', sampleRate: '48000', channels: 'stereo' })
    } else if (preset === 'lossless') {
      setOptions({ format: 'flac', bitrate: 'lossless', sampleRate: 'original', channels: 'original' })
    } else {
      setOptions({ format: 'm4a', bitrate: '256k', sampleRate: '48000', channels: 'stereo' })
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
      tool: 'audio',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options
    })
    setQueueDrawerOpen(true)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
          <Music className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.audio.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.audio.subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5 mr-1">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          {t.common.smartPresets}:
        </span>
        {(
          [
            ['podcast', t.audio.presets.podcast],
            ['music', t.audio.presets.music],
            ['lossless', t.audio.presets.lossless],
            ['apple', t.audio.presets.apple]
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
        filters={[{ name: 'Audio Files', extensions: AUDIO_EXTENSIONS }]}
        onFilesSelected={(selected) => addFilesToTool('audio', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('audio')}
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
                onRemove={(p) => removeFileFromTool('audio', p)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4">
        <AudioOptionsPanel options={options} onChange={setOptions} />
      </div>

      <OutputFolderBar tool="audio" fallbackSourceDir={files[0]?.directory} />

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

