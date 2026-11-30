import { useState } from 'react'
import { Image as ImageIcon, Play, Sparkles } from 'lucide-react'
import { IMAGE_EXTENSIONS } from '@shared/formats'
import type { ImageOptions } from '@shared/types'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function ImageConverterPage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles.image)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs.image)
  const settings = useAppStore((s) => s.settings)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const [options, setOptions] = useState<ImageOptions>({
    format: 'webp',
    quality: 85,
    resizeMode: 'original',
    width: 1920,
    height: 1080,
    percentage: 75,
    maintainAspectRatio: true,
    stripMetadata: true
  })

  const applyPreset = (preset: 'web' | 'high' | 'compact' | 'transparent') => {
    if (preset === 'web') {
      setOptions((p) => ({ ...p, format: 'webp', quality: 82, resizeMode: 'max-width', width: 1920 }))
    } else if (preset === 'high') {
      setOptions((p) => ({ ...p, format: 'jpg', quality: 92, resizeMode: 'original' }))
    } else if (preset === 'compact') {
      setOptions((p) => ({ ...p, format: 'avif', quality: 75, resizeMode: 'original' }))
    } else {
      setOptions((p) => ({ ...p, format: 'png', quality: 95, resizeMode: 'original' }))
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
      tool: 'image',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options
    })
    setQueueDrawerOpen(true)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
          <ImageIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.image.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.image.subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5 mr-1">
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          {t.common.smartPresets}:
        </span>
        {(
          [
            ['web', t.image.presets.web],
            ['high', t.image.presets.high],
            ['compact', t.image.presets.compact],
            ['transparent', t.image.presets.transparent]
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
        filters={[{ name: 'Images (incl. HEIC)', extensions: IMAGE_EXTENSIONS }]}
        onFilesSelected={(selected) => addFilesToTool('image', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('image')}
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
                onRemove={(p) => removeFileFromTool('image', p)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">{t.image.format}</span>
            <select
              value={options.format}
              onChange={(e) =>
                setOptions((p) => ({ ...p, format: e.target.value as ImageOptions['format'] }))
              }
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="webp">WEBP (.webp)</option>
              <option value="jpg">JPEG (.jpg)</option>
              <option value="png">PNG (.png)</option>
              <option value="avif">AVIF (.avif)</option>
              <option value="tiff">TIFF (.tiff)</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">
              {t.image.quality} ({options.quality}%)
            </span>
            <input
              type="range"
              min={10}
              max={100}
              value={options.quality}
              onChange={(e) => setOptions((p) => ({ ...p, quality: Number(e.target.value) }))}
              className="w-full accent-blue-500 mt-2.5"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">{t.image.resizeMode}</span>
            <select
              value={options.resizeMode}
              onChange={(e) =>
                setOptions((p) => ({
                  ...p,
                  resizeMode: e.target.value as ImageOptions['resizeMode']
                }))
              }
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="original">Original Dimensions</option>
              <option value="max-width">Max Width (Fit)</option>
              <option value="max-height">Max Height (Fit)</option>
              <option value="exact">Custom Width × Height</option>
              <option value="percentage">Scale by Percentage (%)</option>
            </select>
          </label>
        </div>

        {options.resizeMode !== 'original' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/[0.06]">
            {(options.resizeMode === 'max-width' || options.resizeMode === 'exact') && (
              <label className="space-y-1.5">
                <span className="text-[12px] font-medium text-slate-300">{t.image.width}</span>
                <input
                  type="number"
                  min={16}
                  max={16000}
                  value={options.width ?? 1920}
                  onChange={(e) => setOptions((p) => ({ ...p, width: Number(e.target.value) }))}
                  className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-1.5 text-[13px] text-slate-100 tabular-nums"
                />
              </label>
            )}

            {(options.resizeMode === 'max-height' || options.resizeMode === 'exact') && (
              <label className="space-y-1.5">
                <span className="text-[12px] font-medium text-slate-300">{t.image.height}</span>
                <input
                  type="number"
                  min={16}
                  max={16000}
                  value={options.height ?? 1080}
                  onChange={(e) => setOptions((p) => ({ ...p, height: Number(e.target.value) }))}
                  className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-1.5 text-[13px] text-slate-100 tabular-nums"
                />
              </label>
            )}

            {options.resizeMode === 'percentage' && (
              <label className="space-y-1.5">
                <span className="text-[12px] font-medium text-slate-300">{t.image.percentage}</span>
                <input
                  type="number"
                  min={5}
                  max={400}
                  value={options.percentage ?? 75}
                  onChange={(e) => setOptions((p) => ({ ...p, percentage: Number(e.target.value) }))}
                  className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-1.5 text-[13px] text-slate-100 tabular-nums"
                />
              </label>
            )}

            {options.resizeMode === 'exact' && (
              <label className="flex items-center gap-2 text-[12.5px] text-slate-300 self-end pb-2">
                <input
                  type="checkbox"
                  checked={options.maintainAspectRatio}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, maintainAspectRatio: e.target.checked }))
                  }
                  className="rounded accent-blue-500"
                />
                <span>{t.image.keepAspect}</span>
              </label>
            )}
          </div>
        )}

        <label className="flex items-center gap-2 text-[12.5px] text-slate-300 pt-1">
          <input
            type="checkbox"
            checked={options.stripMetadata}
            onChange={(e) => setOptions((p) => ({ ...p, stripMetadata: e.target.checked }))}
            className="rounded accent-blue-500"
          />
          <span>{t.image.stripMeta}</span>
        </label>
      </div>

      <OutputFolderBar tool="image" fallbackSourceDir={files[0]?.directory} />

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

