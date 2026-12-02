import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Captions,
  Check,
  CheckCircle2,
  Download,
  FileDown,
  Play,
  Save,
  Trash2,
  X
} from 'lucide-react'
import { AUDIO_EXTENSIONS, VIDEO_EXTENSIONS, formatTimestampMs } from '@shared/formats'
import type { TranscribeOptions, TranscriptionResult, WhisperModelId } from '@shared/types'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function TranscribePage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles.transcribe)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs.transcribe)
  const settings = useAppStore((s) => s.settings)
  const models = useAppStore((s) => s.models)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)
  const activeTranscriptJobId = useAppStore((s) => s.activeTranscriptJobId)
  const jobs = useAppStore((s) => s.jobs)

  const [options, setOptions] = useState<TranscribeOptions>({
    provider: 'local-whisper',
    modelId: 'base',
    language: 'auto',
    exportFormats: ['txt', 'srt'],
    autoExport: true
  })

  const [transcript, setTranscript] = useState<TranscriptionResult | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)
  const [modelError, setModelError] = useState<string | null>(null)

  const cloudConfigured = settings.cloudProvider !== 'none' && settings.cloudApiKeyConfigured

  useEffect(() => {
    const selected = models.find((m) => m.id === options.modelId)
    if (!selected?.downloaded) {
      const firstReady = models.find((m) => m.downloaded)
      if (firstReady) {
        setOptions((p) => ({ ...p, modelId: firstReady.id }))
      }
    }
  }, [models, options.modelId])

  useEffect(() => {
    if (!cloudConfigured && options.provider === 'cloud-future') {
      setOptions((p) => ({ ...p, provider: 'local-whisper' }))
    }
  }, [cloudConfigured, options.provider])

  useEffect(() => {
    if (!activeTranscriptJobId) return
    window.omnishift.getTranscriptionByJob(activeTranscriptJobId).then((res) => {
      if (res) setTranscript(res)
    })
  }, [activeTranscriptJobId, jobs])

  const selectedModel = models.find((m) => m.id === options.modelId)
  const canTranscribe =
    files.length > 0 &&
    (options.provider === 'cloud-future' || Boolean(selectedModel?.downloaded))

  const toggleExportFormat = (fmt: 'txt' | 'srt' | 'vtt') => {
    setOptions((prev) => {
      const exists = prev.exportFormats.includes(fmt)
      const next = exists
        ? prev.exportFormats.filter((f) => f !== fmt)
        : [...prev.exportFormats, fmt]
      return { ...prev, exportFormats: next.length > 0 ? next : ['txt'] }
    })
  }

  const handleDownloadModel = async (id: WhisperModelId) => {
    setModelError(null)
    try {
      await window.omnishift.downloadModel(id)
      setOptions((p) => ({ ...p, modelId: id }))
    } catch (err) {
      setModelError(err instanceof Error ? err.message : 'Model download failed.')
    }
  }

  const handleStart = async () => {
    if (!canTranscribe) return
    const outputDir =
      toolOutputDir ||
      (settings.outputMode === 'custom' && settings.customOutputDir
        ? settings.customOutputDir
        : files[0].directory)

    await window.omnishift.enqueueJobs({
      tool: 'transcribe',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options
    })
    setQueueDrawerOpen(true)
  }

  const handleSegmentChange = (segId: number, newText: string) => {
    setTranscript((prev) => {
      if (!prev) return prev
      const nextSegs = prev.segments.map((s) => (s.id === segId ? { ...s, text: newText } : s))
      return {
        ...prev,
        segments: nextSegs,
        fullText: nextSegs.map((s) => s.text.trim()).filter(Boolean).join('\n')
      }
    })
  }

  const handleSaveEdits = async () => {
    if (!transcript) return
    const updated = await window.omnishift.saveTranscriptionEdits(
      transcript.id,
      transcript.segments
    )
    if (updated) {
      setTranscript(updated)
      setSavedNotice(true)
      setTimeout(() => setSavedNotice(false), 2500)
    }
  }

  const handleExport = async (format: 'txt' | 'srt' | 'vtt') => {
    if (!transcript) return
    try {
      const savedPath = await window.omnishift.exportTranscription(transcript.id, format)
      await window.omnishift.showInFolder(savedPath)
    } catch {
      // User cancelled save dialog
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
          <Captions className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.transcribe.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.transcribe.subtitle}</p>
        </div>
      </div>

      {/* On-Demand Model Manager */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[13.5px] font-semibold text-slate-100">
              {t.transcribe.modelSection}
            </h2>
            <p className="text-[11.5px] text-slate-400 mt-0.5">{t.transcribe.modelNotice}</p>
          </div>
        </div>

        {modelError && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-[12px] text-rose-300">
            {modelError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {models.map((model) => {
            const isSelected = options.modelId === model.id
            return (
              <div
                key={model.id}
                onClick={() => setOptions((p) => ({ ...p, modelId: model.id }))}
                className={`rounded-lg border p-3 cursor-pointer transition-colors flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-blue-500/[0.08] border-blue-500/50'
                    : 'bg-[#0F1218] border-white/[0.07] hover:border-white/[0.15]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[12.5px] font-medium text-slate-100 flex items-center gap-2">
                      <span>{model.name}</span>
                      {model.downloaded && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-medium">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {t.transcribe.ready}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      {model.sizeLabel} • {model.speedLabel} • {model.accuracyLabel}
                    </div>
                  </div>

                  <div
                    className="shrink-0"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}
                  >
                    {model.downloading ? (
                      <button
                        type="button"
                        onClick={() => window.omnishift.cancelModelDownload(model.id)}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px]"
                      >
                        <X className="w-3 h-3" />
                        <span>{t.transcribe.cancelDownload}</span>
                      </button>
                    ) : model.downloaded ? (
                      <button
                        type="button"
                        onClick={() => window.omnishift.deleteModel(model.id)}
                        className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title={t.transcribe.deleteModel}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDownloadModel(model.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-blue-500/20 hover:text-blue-300 text-slate-200 text-[11.5px] font-medium transition-colors"
                      >
                        <Download className="w-3 h-3" />
                        <span>{t.transcribe.downloadModel}</span>
                      </button>
                    )}
                  </div>
                </div>

                {model.downloading && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all duration-150"
                        style={{ width: `${model.downloadProgress}%` }}
                      />
                    </div>
                    <div className="text-[10.5px] text-blue-300 tabular-nums text-right">
                      {model.downloadProgress}%
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Audio/Video File Drop */}
      <DropZone
        compact={files.length > 0}
        filters={[
          {
            name: 'Audio & Video Files',
            extensions: [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS]
          }
        ]}
        onFilesSelected={(selected) => addFilesToTool('transcribe', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('transcribe')}
              className="text-slate-400 hover:text-rose-400 transition-colors"
            >
              {t.common.clearList}
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {files.map((file) => (
              <FileListCard
                key={file.path}
                file={file}
                onRemove={(p) => removeFileFromTool('transcribe', p)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Transcription Options */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">
            {t.transcribe.languageLabel}
          </span>
          <select
            value={options.language}
            onChange={(e) =>
              setOptions((p) => ({
                ...p,
                language: e.target.value as TranscribeOptions['language']
              }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="auto">{t.transcribe.languages.auto}</option>
            <option value="id">{t.transcribe.languages.id}</option>
            <option value="en">{t.transcribe.languages.en}</option>
          </select>
        </label>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">
            {t.transcribe.autoExportLabel}
          </span>
          <div className="flex items-center gap-2 pt-1">
            {(['txt', 'srt', 'vtt'] as const).map((fmt) => {
              const active = options.exportFormats.includes(fmt)
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => toggleExportFormat(fmt)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-medium uppercase border transition-colors ${
                    active
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'bg-[#0F1218] border-white/[0.08] text-slate-400'
                  }`}
                >
                  .{fmt}
                </button>
              )
            })}
          </div>
        </div>

        <label className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">Engine Mode</span>
          <select
            value={options.provider}
            onChange={(e) =>
              setOptions((p) => ({
                ...p,
                provider: e.target.value as TranscribeOptions['provider']
              }))
            }
            className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="local-whisper">Local Whisper (Offline)</option>
            <option value="cloud-future" disabled={!cloudConfigured}>
              {cloudConfigured ? 'Cloud Provider' : 'Cloud Provider (Configure in Settings)'}
            </option>
          </select>
        </label>
      </div>

      {!selectedModel?.downloaded && options.provider === 'local-whisper' && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t.transcribe.downloadFirstWarning}</span>
        </div>
      )}

      <OutputFolderBar tool="transcribe" fallbackSourceDir={files[0]?.directory} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!canTranscribe}
          onClick={handleStart}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-[13.5px] font-medium text-white transition-colors"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>
            {t.common.startTranscribe} ({files.length})
          </span>
        </button>
      </div>

      {/* Transcript Preview & Inline Editor */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold text-white">{t.transcribe.editorTitle}</h2>
            {transcript && (
              <p className="text-[11.5px] text-slate-400 mt-0.5">
                {transcript.inputName} • {transcript.modelId.toUpperCase()} • {transcript.language}
              </p>
            )}
          </div>

          {transcript && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveEdits}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-[12px] font-medium text-emerald-300 transition-colors"
              >
                {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savedNotice ? t.transcribe.savedToast : t.transcribe.saveEdits}</span>
              </button>

              {(['txt', 'srt', 'vtt'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleExport(fmt)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[12px] font-medium text-slate-200 uppercase transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5 text-slate-400" />
                  <span>{fmt}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {!transcript ? (
          <p className="text-[12.5px] text-slate-500 py-4 text-center">
            {t.transcribe.noTranscriptSelected}
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {transcript.segments.map((seg) => (
              <div
                key={seg.id}
                className="flex items-start gap-3 rounded-lg bg-[#0F1218] border border-white/[0.06] p-2.5"
              >
                <span className="shrink-0 text-[11px] font-mono text-blue-300 bg-blue-500/10 px-2 py-1 rounded tabular-nums">
                  {formatTimestampMs(seg.startMs, '.').slice(0, 8)}
                </span>
                <textarea
                  rows={1}
                  value={seg.text}
                  onChange={(e) => handleSegmentChange(seg.id, e.target.value)}
                  className="w-full bg-transparent text-[13px] text-slate-100 resize-y focus:outline-none leading-relaxed"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

