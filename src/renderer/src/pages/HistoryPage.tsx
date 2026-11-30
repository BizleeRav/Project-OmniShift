import { useMemo, useState } from 'react'
import { FileText, FolderOpen, History, Search, Trash2 } from 'lucide-react'
import { formatBytes } from '@shared/formats'
import type { ToolKind } from '@shared/types'
import { StatusBadge } from '@renderer/components/common/StatusBadge'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function HistoryPage() {
  const { t } = useTranslation()
  const history = useAppStore((s) => s.history)
  const refreshHistory = useAppStore((s) => s.refreshHistory)
  const setActiveTranscriptJobId = useAppStore((s) => s.setActiveTranscriptJobId)
  const setActiveSection = useAppStore((s) => s.setActiveSection)

  const [search, setSearch] = useState('')
  const [toolFilter, setToolFilter] = useState<ToolKind | 'all'>('all')

  const filtered = useMemo(() => {
    return history.filter((item) => {
      if (toolFilter !== 'all' && item.tool !== toolFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          item.inputName.toLowerCase().includes(q) ||
          item.targetFormat.toLowerCase().includes(q) ||
          item.tool.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [history, search, toolFilter])

  const handleDelete = async (id: string) => {
    await window.omnishift.deleteHistory(id)
    await refreshHistory()
  }

  const handleClearAll = async () => {
    await window.omnishift.clearHistory()
    await refreshHistory()
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-slate-200">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[19px] font-semibold text-white">{t.history.title}</h1>
            <p className="text-[12.5px] text-slate-400">{t.history.subtitle}</p>
          </div>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-[12px] font-medium text-rose-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.history.clearHistory}</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.history.searchPlaceholder}
            className="w-full rounded-lg bg-[#151922] border border-white/[0.08] pl-9 pr-3 py-2 text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={toolFilter}
          onChange={(e) => setToolFilter(e.target.value as ToolKind | 'all')}
          className="rounded-lg bg-[#151922] border border-white/[0.08] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
        >
          <option value="all">{t.history.allTools}</option>
          <option value="video">{t.nav.video}</option>
          <option value="image">{t.nav.image}</option>
          <option value="document">{t.nav.document}</option>
          <option value="audio">{t.nav.audio}</option>
          <option value="extract-audio">{t.nav['extract-audio']}</option>
          <option value="transcribe">{t.nav.transcribe}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-10 text-center">
          <p className="text-[14px] font-medium text-slate-300">{t.history.emptyTitle}</p>
          <p className="text-[12.5px] text-slate-500 mt-1">{t.history.emptyDesc}</p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#151922] border border-white/[0.07] divide-y divide-white/[0.05]">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <StatusBadge status={item.status} />
                  <span className="text-[13px] font-medium text-slate-100 truncate">
                    {item.inputName}
                  </span>
                  <span className="text-[11px] uppercase px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-300">
                    {item.tool} → {item.targetFormat}
                  </span>
                </div>
                <div className="text-[11.5px] text-slate-400 flex items-center gap-2.5 tabular-nums flex-wrap">
                  <span>{new Date(item.createdAt).toLocaleString()}</span>
                  <span>•</span>
                  <span>
                    {formatBytes(item.inputSize)}
                    {item.outputSize > 0 ? ` → ${formatBytes(item.outputSize)}` : ''}
                  </span>
                  <span>•</span>
                  <span>{(item.durationMs / 1000).toFixed(1)}s</span>
                </div>
                {item.error && <p className="text-[11.5px] text-rose-400">{item.error}</p>}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {item.tool === 'transcribe' && item.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTranscriptJobId(item.id)
                      setActiveSection('transcribe')
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-500/15 hover:bg-blue-500/25 text-[12px] text-blue-300 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t.history.viewTranscript}</span>
                  </button>
                )}

                {item.outputPath && (
                  <button
                    type="button"
                    onClick={() => window.omnishift.showInFolder(item.outputPath)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[12px] text-slate-200 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
                    <span>{t.common.showInFolder}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

