import {
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderOpen,
  Loader2,
  RotateCcw,
  Trash2,
  X,
  XCircle
} from 'lucide-react'
import { formatBytes } from '@shared/formats'
import { useAppStore } from '@renderer/store/useAppStore'
import { useTranslation } from '@renderer/i18n/useTranslation'

export function QueueDrawer() {
  const { t } = useTranslation()
  const jobs = useAppStore((s) => s.jobs)
  const open = useAppStore((s) => s.queueDrawerOpen)
  const setOpen = useAppStore((s) => s.setQueueDrawerOpen)
  const setActiveSection = useAppStore((s) => s.setActiveSection)
  const setActiveTranscriptJobId = useAppStore((s) => s.setActiveTranscriptJobId)

  if (!open) return null

  const sorted = [...jobs].sort((a, b) => b.createdAt - a.createdAt)
  const hasFinished = jobs.some(
    (j) => j.status === 'completed' || j.status === 'failed' || j.status === 'cancelled'
  )

  return (
    <section className="shrink-0 h-64 bg-[#101319] border-t border-white/[0.08] flex flex-col">
      <div className="h-10 px-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="text-[12.5px] font-semibold text-slate-100">
            {t.common.processingQueue}
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">({jobs.length})</span>
        </div>

        <div className="flex items-center gap-2">
          {hasFinished && (
            <button
              type="button"
              onClick={() => window.omnishift.clearFinishedJobs()}
              className="flex items-center gap-1 px-2 py-1 rounded text-[11px] text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t.common.clearFinished}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/[0.06]"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {sorted.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[12.5px] text-slate-500">
            {t.common.noFilesYet}
          </div>
        ) : (
          sorted.map((job) => (
            <div
              key={job.id}
              className="rounded-lg bg-[#151922] border border-white/[0.06] px-3.5 py-2.5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2.5">
                  {job.status === 'processing' && (
                    <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                  )}
                  {job.status === 'queued' && (
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0 mx-1" />
                  )}
                  {job.status === 'completed' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  {(job.status === 'failed' || job.status === 'cancelled') && (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}

                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-slate-100 truncate">
                      {job.inputName}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span className="uppercase font-medium text-slate-300">{job.tool}</span>
                      <span>→</span>
                      <span className="uppercase">{job.targetFormat}</span>
                      <span>•</span>
                      <span className="tabular-nums">{formatBytes(job.inputSize)}</span>
                      {job.outputSize ? (
                        <>
                          <span>→</span>
                          <span className="tabular-nums text-emerald-400">
                            {formatBytes(job.outputSize)}
                          </span>
                        </>
                      ) : null}
                      {job.stageMessage && (
                        <>
                          <span>•</span>
                          <span>{job.stageMessage}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(job.status === 'queued' || job.status === 'processing') && (
                    <>
                      <span className="text-[11.5px] font-medium text-blue-300 tabular-nums mr-1">
                        {job.progress}%
                      </span>
                      <button
                        type="button"
                        onClick={() => window.omnishift.cancelJob(job.id)}
                        className="px-2 py-1 rounded text-[11px] bg-white/[0.05] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition-colors"
                      >
                        {t.common.cancel}
                      </button>
                    </>
                  )}

                  {job.status === 'completed' && job.tool === 'transcribe' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTranscriptJobId(job.id)
                        setActiveSection('transcribe')
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 transition-colors"
                    >
                      <FileText className="w-3 h-3" />
                      <span>{t.history.viewTranscript}</span>
                    </button>
                  )}

                  {job.status === 'completed' && job.outputPath && (
                    <button
                      type="button"
                      onClick={() => window.omnishift.showInFolder(job.outputPath!)}
                      className="flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 transition-colors"
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>{t.common.showInFolder}</span>
                    </button>
                  )}

                  {(job.status === 'failed' || job.status === 'cancelled') && (
                    <button
                      type="button"
                      onClick={() => window.omnishift.retryJob(job.id)}
                      className="flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.common.retry}</span>
                    </button>
                  )}

                  {job.status !== 'processing' && (
                    <button
                      type="button"
                      onClick={() => window.omnishift.removeJob(job.id)}
                      className="p-1 rounded text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]"
                      title={t.common.remove}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {(job.status === 'processing' || job.status === 'queued') && (
                <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-200"
                    style={{ width: `${Math.max(job.progress, job.status === 'processing' ? 3 : 0)}%` }}
                  />
                </div>
              )}

              {job.status === 'failed' && job.error && (
                <p className="text-[11px] text-rose-400 break-words">{job.error}</p>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  )
}

