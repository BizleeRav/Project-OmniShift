import {
  AudioLines,
  Captions,
  FileText,
  Film,
  History,
  Home,
  Image,
  Music,
  Settings,
  Languages
} from 'lucide-react'
import type { NavSection } from '@shared/types'
import { useAppStore } from '@renderer/store/useAppStore'
import { useTranslation } from '@renderer/i18n/useTranslation'

interface NavItem {
  id: NavSection
  icon: React.ComponentType<{ className?: string }>
  group: 'workspace' | 'tools' | 'system'
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', icon: Home, group: 'workspace' },
  { id: 'video', icon: Film, group: 'tools' },
  { id: 'image', icon: Image, group: 'tools' },
  { id: 'document', icon: FileText, group: 'tools' },
  { id: 'audio', icon: Music, group: 'tools' },
  { id: 'extract-audio', icon: AudioLines, group: 'tools' },
  { id: 'transcribe', icon: Captions, group: 'tools' },
  { id: 'history', icon: History, group: 'system' },
  { id: 'settings', icon: Settings, group: 'system' }
]

export function Sidebar() {
  const { t, language } = useTranslation()
  const activeSection = useAppStore((s) => s.activeSection)
  const setActiveSection = useAppStore((s) => s.setActiveSection)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const jobs = useAppStore((s) => s.jobs)

  const activeJobsByTool = new Map<string, number>()
  for (const job of jobs) {
    if (job.status === 'queued' || job.status === 'processing') {
      activeJobsByTool.set(job.tool, (activeJobsByTool.get(job.tool) ?? 0) + 1)
    }
  }

  const renderGroup = (group: NavItem['group'], label: string) => {
    const items = NAV_ITEMS.filter((item) => item.group === group)
    return (
      <div className="space-y-0.5">
        <div className="px-3 pt-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </div>
        {items.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.id
          const activeCount = activeJobsByTool.get(item.id) ?? 0

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`group relative w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-white/[0.08] text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-blue-500" />
              )}
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? 'text-blue-400' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span className="truncate">{t.nav[item.id]}</span>
              </span>
              {activeCount > 0 && (
                <span className="tabular-nums text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300">
                  {activeCount}
                </span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <aside className="w-[232px] shrink-0 bg-[#101319] border-r border-white/[0.06] flex flex-col justify-between p-2.5">
      <nav className="space-y-1 overflow-y-auto pr-0.5">
        {renderGroup('workspace', t.navGroups.workspace)}
        {renderGroup('tools', t.navGroups.tools)}
        {renderGroup('system', t.navGroups.system)}
      </nav>

      <div className="pt-2 border-t border-white/[0.06] space-y-2">
        <button
          type="button"
          onClick={() => updateSettings({ language: language === 'en' ? 'id' : 'en' })}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-[12px] text-slate-300 transition-colors"
        >
          <span className="flex items-center gap-2">
            <Languages className="w-3.5 h-3.5 text-slate-400" />
            <span>{language === 'en' ? 'English' : 'Indonesia'}</span>
          </span>
          <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
            {language.toUpperCase()}
          </span>
        </button>
      </div>
    </aside>
  )
}

