import { app } from 'electron'
import { autoUpdater, type ProgressInfo, type UpdateInfo } from 'electron-updater'
import type { UpdateState } from '@shared/types'

function normalizeReleaseNotes(notes: UpdateInfo['releaseNotes']): string | undefined {
  if (!notes) return undefined
  if (typeof notes === 'string') return notes
  if (Array.isArray(notes)) {
    const joined = notes
      .map((entry) => (typeof entry === 'string' ? entry : entry?.note ?? ''))
      .filter(Boolean)
      .join('\n')
    return joined || undefined
  }
  return undefined
}

function formatUpdaterError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (msg.includes('404') || msg.includes('Cannot find latest.yml')) {
    return 'No published release found on GitHub yet.'
  }
  if (msg.includes('ERR_INTERNET_DISCONNECTED') || msg.includes('ENOTFOUND') || msg.includes('ETIMEDOUT')) {
    return 'Unable to reach GitHub. Check your internet connection.'
  }
  return msg
}

export class AppUpdaterService {
  private state: UpdateState
  private listeners = new Set<(state: UpdateState) => void>()

  constructor() {
    this.state = {
      currentVersion: app.getVersion(),
      status: 'idle',
      downloadPercent: 0
    }

    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true

    autoUpdater.on('checking-for-update', () => {
      this.setState({ status: 'checking', error: undefined })
    })

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.setState({
        status: 'available',
        latestVersion: info.version,
        releaseNotes: normalizeReleaseNotes(info.releaseNotes),
        downloadPercent: 0,
        error: undefined
      })
    })

    autoUpdater.on('update-not-available', (info: UpdateInfo) => {
      this.setState({
        status: 'not-available',
        latestVersion: info.version,
        downloadPercent: 0,
        error: undefined
      })
    })

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      this.setState({
        status: 'downloading',
        downloadPercent: Math.min(99, Math.max(0, Math.round(progress.percent))),
        error: undefined
      })
    })

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.setState({
        status: 'downloaded',
        latestVersion: info.version,
        downloadPercent: 100,
        error: undefined
      })
    })

    autoUpdater.on('error', (err) => {
      if (this.state.status === 'checking' || this.state.status === 'idle') {
        return
      }
      this.setState({
        status: 'error',
        error: formatUpdaterError(err)
      })
    })
  }

  getState(): UpdateState {
    return { ...this.state }
  }

  subscribe(listener: (state: UpdateState) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private setState(patch: Partial<UpdateState>): void {
    this.state = { ...this.state, ...patch }
    const snapshot = this.getState()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  async checkForUpdates(silent = false): Promise<UpdateState> {
    if (!app.isPackaged) {
      this.setState({
        status: 'not-available',
        latestVersion: app.getVersion(),
        error: undefined
      })
      return this.getState()
    }

    try {
      this.setState({ status: 'checking', error: undefined })
      await autoUpdater.checkForUpdates()
      return this.getState()
    } catch (err) {
      if (silent) {
        this.setState({ status: 'idle', error: undefined })
      } else {
        this.setState({ status: 'error', error: formatUpdaterError(err) })
      }
      return this.getState()
    }
  }

  async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) return
    this.setState({ status: 'downloading', downloadPercent: 0, error: undefined })
    try {
      await autoUpdater.downloadUpdate()
    } catch (err) {
      this.setState({ status: 'error', error: formatUpdaterError(err) })
      throw err
    }
  }

  quitAndInstall(): void {
    if (!app.isPackaged) return
    autoUpdater.quitAndInstall(false, true)
  }

  scheduleStartupCheck(): void {
    if (!app.isPackaged) return
    setTimeout(() => {
      void this.checkForUpdates(true)
    }, 5000)
  }
}

