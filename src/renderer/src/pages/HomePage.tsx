import { useState } from 'react'
import {
  ArrowRight,
  AudioLines,
  Captions,
  CheckCircle2,
  Cpu,
  FileText,
  Film,
  FolderOpen,
  HardDrive,
  Image,
  Music
} from 'lucide-react'
import { formatBytes } from '@shared/formats'
import type { InspectedFile, ToolKind } from '@shared/types'
import { DropZone } from '@renderer/components/common/DropZone'
import { StatusBadge } from '@renderer/components/common/StatusBadge'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

const TOOL_CARDS: Array<{
  id: ToolKind
  icon: React.ComponentType<{ className?: string }>
  accent: string
}> = [
  { id: 'video', icon: Film, accent: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  { id: 'image', icon: Image, accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20' },
  { id: 'document', icon: FileText, accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  { id: 'audio', icon: Music, accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  { id: 'extract-audio', icon: AudioLines, accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' },
  { id: 'transcribe', icon: Captions, accent: 'text-teal-400 bg-teal-500/10 border-teal-500/20' }
]

export function HomePage() {
  const { t } = useTranslation()
  const setActiveSection = useAppStore((s) => s.setActiveSection)
  const addFilesToTool = useAppStore((s) => s.addFilesToTool)
  const history = useAppStore((s) => s.history)
  const stats = useAppStore((s) => s.stats)
  const diagnostics = useAppStore((s) => s.diagnostics)

  const [pendingRouteFiles, setPendingRouteFiles] = useState<InspectedFile[]>([])

  const routeFilesToTool = (tool: ToolKind, files: InspectedFile[]) => {
    addFilesToTool(tool, files)
    setPendingRouteFiles([])
    setActiveSection(tool)
  }

  const handleHomeDrop = (files: InspectedFile[]) => {
    if (files.length === 0) return
    const firstSuggestion = files[0].suggestedTool
    const allSame =
      firstSuggestion && files.every((f) => f.suggestedTool === firstSuggestion)

    if (allSame && firstSuggestion !== 'video' && firstSuggestion !== 'audio') {
      routeFilesToTool(firstSuggestion, files)
      return
    }
    setPendingRouteFiles(files)
  }

  const readyEnginesCount = diagnostics
    ? [
        diagnostics.ffmpegAvailable,
        diagnostics.sharpAvailable,
        diagnostics.whisperAddonAvailable,
        diagnostics.msOfficeAvailable || diagnostics.libreOfficeAvailable
      ].filter(Boolean).length
    : 3

  const maxDaily = Math.max(1, ...(stats?.recentDaily.map((d) => d.count) ?? [1]))

  return (
    <div className="space-y-6 pb-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-white">
            {t.home.welcomeTitle}
          </h1>
          <p className="text-[13.5px] text-slate-400 mt-1 max-w-2xl leading-relaxed">
            {t.home.welcomeSubtitle}
          </p>
        </div>
      </div>

      {/* Smart Drag & Drop Area */}
      <div className="space-y-3">
        <DropZone
          title={t.home.dropTitle}
          subtitle={t.home.dropSubtitle}
          onFilesSelected={handleHomeDrop}
        />

        {pendingRouteFiles.length > 0 && (
          <div className="rounded-xl bg-[#151922] border border-blue-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12.5px] text-slate-200">
              <span className="font-medium text-white">{pendingRouteFiles.length}</span>{' '}
              file(s) ready • <span className="text-slate-400">{t.home.smartRoutePrompt}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                ['video', 'image', 'document', 'audio', 'extract-audio', 'transcribe'] as ToolKind[]
              ).map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() => routeFilesToTool(tool, pendingRouteFiles)}
                  className="px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-blue-500/20 hover:text-blue-300 border border-white/[0.08] text-[12px] font-medium text-slate-200 transition-colors"
                >
                  {t.nav[tool]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Stats + 7-Day Activity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-7 grid grid-cols-3 gap-3.5">
          <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400 text-[12px]">
              <span>{t.home.statsCompleted}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-[24px] font-semibold text-white tabular-nums mt-3">
              {stats?.totalCompleted ?? 0}
            </div>
          </div>

          <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400 text-[12px]">
              <span>{t.home.statsSaved}</span>
              <HardDrive className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-[24px] font-semibold text-white tabular-nums mt-3">
              {formatBytes(stats?.totalBytesSaved ?? 0)}
            </div>
          </div>

          <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400 text-[12px]">
              <span>{t.home.statsEngines}</span>
              <Cpu className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-[24px] font-semibold text-white tabular-nums mt-3">
              {readyEnginesCount}/4
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#151922] border border-white/[0.07] p-4 flex flex-col justify-between">
          <div className="text-[12px] text-slate-400 mb-3">{t.home.activityLast7Days}</div>
          <div className="flex items-end gap-2 h-14">
            {(stats?.recentDaily ?? []).map((day) => {
              const pct = day.count === 0 ? 8 : Math.max(18, Math.round((day.count / maxDaily) * 100))
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="w-full h-10 flex items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all ${
                        day.count > 0 ? 'bg-blue-500/80' : 'bg-white/[0.07]'
                      }`}
                      style={{ height: `${pct}%` }}
                      title={`${day.date}: ${day.count}`}
                    />
                  </div>
                  <span className="text-[9.5px] text-slate-500 tabular-nums">
                    {day.date.slice(5)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Quick Access Tools */}
      <div className="space-y-3">
        <h2 className="text-[13.5px] font-semibold text-slate-200">{t.home.quickTools}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {TOOL_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveSection(card.id)}
                className="group text-left rounded-xl bg-[#151922] hover:bg-[#1A1F2B] border border-white/[0.07] hover:border-white/[0.14] p-4 transition-all duration-150 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${card.accent}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-medium text-slate-100 group-hover:text-white">
                      {t.nav[card.id]}
                    </div>
                    <div className="text-[11.5px] text-slate-400 mt-0.5 leading-snug">
                      {t.home.toolsDesc[card.id]}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
              </button>
            )
          })}
        </div>
      </div>

      {/* Recent Conversions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[13.5px] font-semibold text-slate-200">
            {t.home.recentConversions}
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('history')}
              className="text-[12px] text-blue-400 hover:text-blue-300 transition-colors"
            >
              {t.home.viewAllHistory}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl bg-[#151922] border border-white/[0.06] p-6 text-center">
            <p className="text-[13px] font-medium text-slate-300">{t.home.noRecentTitle}</p>
            <p className="text-[12px] text-slate-500 mt-1">{t.home.noRecentDesc}</p>
          </div>
        ) : (
          <div className="rounded-xl bg-[#151922] border border-white/[0.07] divide-y divide-white/[0.05]">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <StatusBadge status={item.status} />
                  <span className="font-medium text-slate-100 truncate">{item.inputName}</span>
                  <span className="text-[11px] uppercase px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-300 shrink-0">
                    → {item.targetFormat}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11.5px] text-slate-400 tabular-nums hidden sm:inline">
                    {formatBytes(item.inputSize)}
                    {item.outputSize > 0 ? ` → ${formatBytes(item.outputSize)}` : ''}
                  </span>
                  {item.outputPath && (
                    <button
                      type="button"
                      onClick={() => window.omnishift.showInFolder(item.outputPath)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                      title={t.common.showInFolder}
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

