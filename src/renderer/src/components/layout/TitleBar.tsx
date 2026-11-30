import { Activity, ArrowDownCircle, Layers, RotateCw, ShieldCheck } from 'lucide-react'
import { useAppStore } from '@renderer/store/useAppStore'
import { useTranslation } from '@renderer/i18n/useTranslation'

export function TitleBar() {
  const { t } = useTranslation()
  const jobs = useAppStore((s) => s.jobs)
  const updateState = useAppStore((s) => s.updateState)
  const setActiveSection = useAppStore((s) => s.setActiveSection)
  const queueDrawerOpen = useAppStore((s) => s.queueDrawerOpen)
  const setQueueDrawerOpen = useAppStore((s) => s.setQueueDrawerOpen)

  const activeCount = jobs.filter((j) => j.status === 'queued' || j.status === 'processing').length
  const totalCount = jobs.length

  return (
    <header className="titlebar-drag h-10 shrink-0 flex items-center justify-between pl-4 pr-[144px] bg-[#0B0D11] border-b border-white/[0.06]">
      <div className="flex items-center gap-2.5">
        <div className="w-5 h-5 rounded-md bg-blue-500/15 border border-blue-400/30 flex items-center justify-center">
          <Layers className="w-3.5 h-3.5 text-blue-400" />
        </div>
        <span className="text-[13px] font-semibold tracking-tight text-slate-100">OmniShift</span>
        <span className="text-[11px] text-slate-500 hidden sm:inline">•</span>
        <span className="text-[11px] text-slate-400 hidden sm:inline">{t.appTagline}</span>
      </div>

      <div className="titlebar-no-drag flex items-center gap-2">
        {(updateState.status === 'available' || updateState.status === 'downloaded') && (
          <button
            type="button"
            onClick={() => {
              if (updateState.status === 'downloaded') {
                void window.omnishift.installUpdate()
              } else {
                setActiveSection('settings')
              }
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors"
          >
            {updateState.status === 'downloaded' ? (
              <RotateCw className="w-3.5 h-3.5" />
            ) : (
              <ArrowDownCircle className="w-3.5 h-3.5" />
            )}
            <span>
              {updateState.status === 'downloaded'
                ? t.updates.badgeReady
                : `${t.updates.badgeAvailable}${updateState.latestVersion ? ` v${updateState.latestVersion}` : ''}`}
            </span>
          </button>
        )}

        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.06] text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t.localPrivateBadge}</span>
        </div>

        <button
          type="button"
          onClick={() => setQueueDrawerOpen(!queueDrawerOpen)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors border ${
            activeCount > 0
              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30 hover:bg-blue-500/20'
              : queueDrawerOpen
                ? 'bg-white/[0.08] text-slate-200 border-white/[0.12]'
                : 'bg-white/[0.03] text-slate-300 border-white/[0.06] hover:bg-white/[0.06]'
          }`}
        >
          <Activity className={`w-3.5 h-3.5 ${activeCount > 0 ? 'animate-pulse text-blue-400' : ''}`} />
          <span>{t.common.processingQueue}</span>
          {totalCount > 0 && (
            <span className="tabular-nums px-1.5 py-0.2 rounded bg-black/30 text-[10.5px]">
              {activeCount > 0 ? `${activeCount}/${totalCount}` : totalCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}

