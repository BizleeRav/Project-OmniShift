import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, FileText, Info, Play } from 'lucide-react'
import { DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS, getSupportedDocumentTargets } from '@shared/formats'
import type { DocumentOptions } from '@shared/types'
import { DropZone } from '@renderer/components/common/DropZone'
import { FileListCard } from '@renderer/components/common/FileListCard'
import { OutputFolderBar } from '@renderer/components/common/OutputFolderBar'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function DocumentConverterPage() {
  const { t } = useTranslation()
  const files = useAppStore((s) => s.toolFiles.document)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const removeFileFromTool = useAppStore((s) => s.removeFileFromTool)
  const clearFilesFromTool = useAppStore((s) => s.clearFilesFromTool)
  const toolOutputDir = useAppStore((s) => s.toolOutputDirs.document)
  const settings = useAppStore((s) => s.settings)
  const diagnostics = useAppStore((s) => s.diagnostics)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const supportedTargets = useMemo(() => {
    if (files.length === 0) {
      return ['pdf', 'docx', 'txt', 'html', 'csv', 'json', 'xlsx'] as DocumentOptions['targetFormat'][]
    }
    const perFile = files.map((f) => getSupportedDocumentTargets(f.ext))
    const common = perFile[0].filter((fmt) => perFile.every((list) => list.includes(fmt)))
    return common.length > 0 ? common : perFile[0]
  }, [files])

  const [targetFormat, setTargetFormat] = useState<DocumentOptions['targetFormat']>('pdf')

  useEffect(() => {
    if (!supportedTargets.includes(targetFormat) && supportedTargets.length > 0) {
      setTargetFormat(supportedTargets[0])
    }
  }, [supportedTargets, targetFormat])

  const hasOfficePdfEngine = Boolean(
    diagnostics?.msOfficeAvailable || diagnostics?.libreOfficeAvailable
  )

  const handleConvert = async () => {
    if (files.length === 0) return
    const outputDir =
      toolOutputDir ||
      (settings.outputMode === 'custom' && settings.customOutputDir
        ? settings.customOutputDir
        : files[0].directory)

    await window.omnishift.enqueueJobs({
      tool: 'document',
      inputPaths: files.map((f) => f.path),
      outputDir,
      options: { targetFormat }
    })
    setQueueDrawerOpen(true)
  }

  const allAllowedExts = Array.from(new Set([...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS]))

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
          <FileText className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.document.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.document.subtitle}</p>
        </div>
      </div>

      {/* Engine Status Banner */}
      <div
        className={`rounded-xl border px-4 py-3 flex items-start gap-3 text-[12.5px] ${
          hasOfficePdfEngine
            ? 'bg-emerald-500/[0.06] border-emerald-500/20 text-emerald-200'
            : 'bg-amber-500/[0.06] border-amber-500/20 text-amber-200'
        }`}
      >
        {hasOfficePdfEngine ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <div className="font-medium">
            {hasOfficePdfEngine ? t.document.officeReady : t.document.officeMissing}
            {hasOfficePdfEngine && (
              <span className="ml-2 text-[11px] text-slate-300 font-normal">
                {[
                  diagnostics?.msOfficeAvailable ? t.document.officeMsDetected : null,
                  diagnostics?.libreOfficeAvailable ? t.document.officeLoDetected : null
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </span>
            )}
          </div>
          {!hasOfficePdfEngine && (
            <p className="text-[11.5px] text-amber-200/80">{t.document.officeMissingHelp}</p>
          )}
        </div>
      </div>

      <DropZone
        compact={files.length > 0}
        filters={[{ name: 'Documents & Images', extensions: allAllowedExts }]}
        onFilesSelected={(selected) => addFilesToTool('document', selected)}
      />

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">
              {t.common.selectedFiles} ({files.length})
            </span>
            <button
              type="button"
              onClick={() => clearFilesFromTool('document')}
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
                onRemove={(p) => removeFileFromTool('document', p)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-3">
        <div className="text-[12px] font-medium text-slate-300">{t.document.targetFormat}</div>
        <div className="flex flex-wrap gap-2">
          {supportedTargets.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setTargetFormat(fmt)}
              className={`px-3.5 py-2 rounded-lg text-[12.5px] font-medium uppercase border transition-colors ${
                targetFormat === fmt
                  ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                  : 'bg-[#0F1218] border-white/[0.08] text-slate-300 hover:border-white/[0.18]'
              }`}
            >
              .{fmt}
            </button>
          ))}
        </div>

        {files.some((f) => f.ext === 'pdf') && targetFormat === 'docx' && (
          <div className="flex items-start gap-2 text-[11.5px] text-slate-400 pt-1">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span>{t.document.pdfToWordNote}</span>
          </div>
        )}
      </div>

      <OutputFolderBar tool="document" fallbackSourceDir={files[0]?.directory} />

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

