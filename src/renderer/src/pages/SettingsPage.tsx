import { useState } from 'react'
import {
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  RotateCw,
  Settings as SettingsIcon,
  Shield,
  XCircle
} from 'lucide-react'
import type { LanguageCode } from '@shared/types'
import { useTranslation } from '@renderer/i18n/useTranslation'
import { useAppStore } from '@renderer/store/useAppStore'

export function SettingsPage() {
  const { t } = useTranslation()
  const settings = useAppStore((s) => s.settings)
  const diagnostics = useAppStore((s) => s.diagnostics)
  const updateState = useAppStore((s) => s.updateState)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const refreshDiagnostics = useAppStore((s) => s.refreshDiagnostics)

  const [apiKeyInput, setApiKeyInput] = useState('')
  const [keySavedBanner, setKeySavedBanner] = useState(false)

  const pickCustomOutput = async () => {
    const picked = await window.omnishift.selectFolderDialog(settings.customOutputDir || undefined)
    if (picked) {
      await updateSettings({ customOutputDir: picked })
    }
  }

  const pickLibreOffice = async () => {
    const files = await window.omnishift.openFilesDialog({
      multi: false,
      filters: [{ name: 'Executable', extensions: ['exe'] }]
    })
    if (files[0]) {
      await updateSettings({ libreOfficePath: files[0] })
    }
  }

  const saveCloudKey = async () => {
    await updateSettings({ cloudApiKeyPlain: apiKeyInput })
    setApiKeyInput('')
    setKeySavedBanner(true)
    setTimeout(() => setKeySavedBanner(false), 2500)
  }

  const StatusPill = ({ ok, label }: { ok?: boolean; label: string }) => (
    <div className="flex items-center justify-between rounded-lg bg-[#0F1218] border border-white/[0.06] px-3 py-2 text-[12.5px]">
      <span className="text-slate-300">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium text-[11.5px]">
          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-slate-500 text-[11.5px]">
          <XCircle className="w-3.5 h-3.5" /> Not found
        </span>
      )}
    </div>
  )

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-slate-200">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[19px] font-semibold text-white">{t.settings.title}</h1>
          <p className="text-[12.5px] text-slate-400">{t.settings.subtitle}</p>
        </div>
      </div>

      {/* General */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-4">
        <h2 className="text-[13.5px] font-semibold text-white">{t.settings.general}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">{t.settings.language}</span>
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as LanguageCode })}
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">
              {t.settings.concurrency}
            </span>
            <select
              value={settings.maxConcurrentJobs}
              onChange={(e) => updateSettings({ maxConcurrentJobs: Number(e.target.value) })}
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value={1}>1 task (Low CPU/RAM)</option>
              <option value={2}>2 tasks (Balanced)</option>
              <option value={3}>3 tasks (Fast Batch)</option>
              <option value={4}>4 tasks (Maximum)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Output Behavior */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-4">
        <h2 className="text-[13.5px] font-semibold text-white">{t.settings.outputSection}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">
              {t.settings.defaultOutputMode}
            </span>
            <select
              value={settings.outputMode}
              onChange={(e) =>
                updateSettings({
                  outputMode: e.target.value as 'same-as-source' | 'custom'
                })
              }
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="same-as-source">{t.common.sameAsSource}</option>
              <option value="custom">{t.common.customFolder}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">
              {t.settings.conflictMode}
            </span>
            <select
              value={settings.conflictResolution}
              onChange={(e) =>
                updateSettings({
                  conflictResolution: e.target.value as 'rename' | 'overwrite'
                })
              }
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="rename">{t.settings.conflictRename}</option>
              <option value="overwrite">{t.settings.conflictOverwrite}</option>
            </select>
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">
            {t.settings.customOutputDir}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={settings.customOutputDir}
              className="flex-1 rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[12.5px] text-slate-300"
            />
            <button
              type="button"
              onClick={pickCustomOutput}
              className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[12.5px] text-slate-200 transition-colors"
            >
              {t.common.chooseFolder}
            </button>
          </div>
        </div>
      </div>

      {/* Local Processing Engines Diagnostics */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[13.5px] font-semibold text-white">{t.settings.engines}</h2>
          <button
            type="button"
            onClick={() => refreshDiagnostics()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[12px] text-slate-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.settings.recheckEngines}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <StatusPill ok={diagnostics?.ffmpegAvailable} label="FFmpeg (Video & Audio)" />
          <StatusPill ok={diagnostics?.ffprobeAvailable} label="FFprobe (Media Inspector)" />
          <StatusPill ok={diagnostics?.sharpAvailable} label="Sharp / libvips (Images)" />
          <StatusPill ok={diagnostics?.heicAvailable} label="libheif (HEIC Decoder)" />
          <StatusPill ok={diagnostics?.whisperAddonAvailable} label="Whisper.cpp (Local Speech)" />
          <StatusPill
            ok={diagnostics?.msOfficeAvailable}
            label={`Microsoft Office (${
              diagnostics?.msOfficeApps
                ? [
                    diagnostics.msOfficeApps.word ? 'Word' : null,
                    diagnostics.msOfficeApps.excel ? 'Excel' : null,
                    diagnostics.msOfficeApps.powerpoint ? 'PPT' : null
                  ]
                    .filter(Boolean)
                    .join('/') || 'None'
                : 'None'
            })`}
          />
          <StatusPill ok={diagnostics?.libreOfficeAvailable} label="LibreOffice Headless" />
        </div>

        <label className="flex items-center gap-2 text-[12.5px] text-slate-300 pt-1">
          <input
            type="checkbox"
            checked={settings.preferMsOfficeForPdf}
            onChange={(e) => updateSettings({ preferMsOfficeForPdf: e.target.checked })}
            className="rounded accent-blue-500"
          />
          <span>{t.settings.preferMsOffice}</span>
        </label>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-slate-300">
            {t.settings.libreOfficeOverride}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={settings.libreOfficePath || diagnostics?.libreOfficePath || ''}
              onChange={(e) => updateSettings({ libreOfficePath: e.target.value })}
              placeholder="C:\Program Files\LibreOffice\program\soffice.exe"
              className="flex-1 rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[12.5px] text-slate-300"
            />
            <button
              type="button"
              onClick={pickLibreOffice}
              className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[12.5px] text-slate-200 transition-colors"
            >
              Browse
            </button>
          </div>
        </div>
      </div>

      {/* Application Updates */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[13.5px] font-semibold text-white">{t.updates.sectionTitle}</h2>
            <p className="text-[12px] text-slate-400 mt-0.5">
              {t.updates.currentVersion}:{' '}
              <span className="text-slate-200 font-medium tabular-nums">
                v{updateState.currentVersion}
              </span>{' '}
              • {t.updates.repoLabel}:{' '}
              <span className="text-slate-300">BizleeRav/Project-OmniShift</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {updateState.status === 'available' && (
              <button
                type="button"
                onClick={() => void window.omnishift.downloadUpdate()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-[12px] font-medium text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {t.updates.downloadBtn}
                  {updateState.latestVersion ? ` (v${updateState.latestVersion})` : ''}
                </span>
              </button>
            )}

            {updateState.status === 'downloaded' && (
              <button
                type="button"
                onClick={() => void window.omnishift.installUpdate()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[12px] font-medium text-white transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{t.updates.restartInstallBtn}</span>
              </button>
            )}

            <button
              type="button"
              disabled={updateState.status === 'checking' || updateState.status === 'downloading'}
              onClick={() => void window.omnishift.checkForUpdates()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-50 text-[12px] font-medium text-slate-200 transition-colors"
            >
              {updateState.status === 'checking' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{t.updates.checkNow}</span>
            </button>
          </div>
        </div>

        {updateState.status === 'checking' && (
          <p className="text-[12px] text-slate-400">{t.updates.checking}</p>
        )}
        {updateState.status === 'not-available' && (
          <p className="text-[12px] text-emerald-400">{t.updates.upToDate}</p>
        )}
        {updateState.status === 'available' && (
          <p className="text-[12px] text-blue-300">
            {t.updates.available}: v{updateState.latestVersion}
          </p>
        )}
        {updateState.status === 'downloading' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-blue-300 tabular-nums">
              <span>{t.updates.downloading}...</span>
              <span>{updateState.downloadPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-150"
                style={{ width: `${updateState.downloadPercent}%` }}
              />
            </div>
          </div>
        )}
        {updateState.status === 'downloaded' && (
          <p className="text-[12px] text-emerald-400">
            {t.updates.downloaded}
            {updateState.latestVersion ? ` (v${updateState.latestVersion})` : ''}.
          </p>
        )}
        {updateState.status === 'error' && updateState.error && (
          <p className="text-[12px] text-rose-400">{updateState.error}</p>
        )}
      </div>

      {/* Future Optional Cloud Transcription */}
      <div className="rounded-xl bg-[#151922] border border-white/[0.07] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" />
          <h2 className="text-[13.5px] font-semibold text-white">{t.settings.cloudSection}</h2>
        </div>
        <p className="text-[12px] text-slate-400">{t.settings.cloudDesc}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">
              {t.settings.cloudProvider}
            </span>
            <select
              value={settings.cloudProvider}
              onChange={(e) =>
                updateSettings({
                  cloudProvider: e.target.value as 'none' | 'openai' | 'groq'
                })
              }
              className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="none">Disabled (Local Only)</option>
              <option value="openai">OpenAI Whisper (Future Slot)</option>
              <option value="groq">Groq Whisper (Future Slot)</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-[12px] font-medium text-slate-300">{t.settings.cloudApiKey}</span>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  settings.cloudApiKeyConfigured ? '•••••••••••••••• (Configured)' : 'sk-...'
                }
                className="flex-1 rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={saveCloudKey}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[12.5px] text-slate-200 transition-colors"
              >
                {t.settings.saveApiKey}
              </button>
            </div>
            {keySavedBanner && (
              <p className="text-[11px] text-emerald-400">{t.settings.keySaved}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

