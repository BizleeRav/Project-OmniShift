import { Folder, FolderOpen, RotateCcw } from 'lucide-react'
import type { ToolKind } from '@shared/types'
import { useAppStore } from '@renderer/store/useAppStore'
import { useTranslation } from '@renderer/i18n/useTranslation'

interface OutputFolderBarProps {
  tool: ToolKind
  fallbackSourceDir?: string
}

export function OutputFolderBar({ tool, fallbackSourceDir }: OutputFolderBarProps) {
  const { t } = useTranslation()
  const settings = useAppStore((s) => s.settings)
  const toolOutputDirs = useAppStore((s) => s.toolOutputDirs)
  const setToolOutputDir = useAppStore((s) => s.setToolOutputDir)

  const overrideDir = toolOutputDirs[tool]
  const effectiveDir =
    overrideDir ||
    (settings.outputMode === 'custom' && settings.customOutputDir
      ? settings.customOutputDir
      : fallbackSourceDir || settings.customOutputDir)

  const handleChoose = async () => {
    const picked = await window.omnishift.selectFolderDialog(effectiveDir || undefined)
    if (picked) {
      setToolOutputDir(tool, picked)
    }
  }

  return (
    <div className="rounded-lg bg-[#151922] border border-white/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="min-w-0 flex items-center gap-2.5">
        <Folder className="w-4 h-4 text-slate-400 shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400">
            {t.common.outputDestination}
          </div>
          <div className="text-[12.5px] text-slate-200 truncate">
            {overrideDir
              ? overrideDir
              : settings.outputMode === 'same-as-source' && !fallbackSourceDir
                ? t.common.sameAsSource
                : effectiveDir || t.common.sameAsSource}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {overrideDir && (
          <button
            type="button"
            onClick={() => setToolOutputDir(tool, '')}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] transition-colors"
            title="Reset"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={handleChoose}
          className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[12px] font-medium text-slate-200 transition-colors"
        >
          {t.common.chooseFolder}
        </button>

        {effectiveDir && (
          <button
            type="button"
            onClick={() => window.omnishift.openFolder(effectiveDir)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[12px] font-medium text-slate-200 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
            <span>{t.common.openFolder}</span>
          </button>
        )}
      </div>
    </div>
  )
}

