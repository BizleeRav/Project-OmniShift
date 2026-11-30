import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC_CHANNELS } from '@shared/ipcChannels'
import type {
  AppSettings,
  ConversionJob,
  EnqueueJobRequest,
  HistoryRecord,
  HistoryStats,
  InspectedFile,
  SystemDiagnostics,
  ToolKind,
  TranscriptionResult,
  TranscriptionSegment,
  UpdateState,
  WhisperModelId,
  WhisperModelInfo
} from '@shared/types'

export interface OmniShiftApi {
  getPathForFile: (file: File) => string
  inspectFiles: (paths: string[]) => Promise<InspectedFile[]>
  openFilesDialog: (options?: { filters?: Array<{ name: string; extensions: string[] }>; multi?: boolean }) => Promise<string[]>
  selectFolderDialog: (defaultPath?: string) => Promise<string | null>
  saveFileDialog: (defaultPath: string, filters: Array<{ name: string; extensions: string[] }>) => Promise<string | null>
  openFolder: (folderPath: string) => Promise<void>
  showInFolder: (filePath: string) => Promise<void>
  openPath: (filePath: string) => Promise<void>

  enqueueJobs: (request: EnqueueJobRequest) => Promise<ConversionJob[]>
  cancelJob: (jobId: string) => Promise<void>
  retryJob: (jobId: string) => Promise<void>
  removeJob: (jobId: string) => Promise<void>
  clearFinishedJobs: () => Promise<void>
  listJobs: () => Promise<ConversionJob[]>
  onQueueUpdated: (cb: (jobs: ConversionJob[]) => void) => () => void

  listHistory: (options?: { limit?: number; tool?: ToolKind | 'all'; search?: string }) => Promise<HistoryRecord[]>
  deleteHistory: (id: string) => Promise<void>
  clearHistory: () => Promise<void>
  getHistoryStats: () => Promise<HistoryStats>

  getSettings: () => Promise<AppSettings>
  updateSettings: (patch: Partial<AppSettings> & { cloudApiKeyPlain?: string }) => Promise<AppSettings>
  getDiagnostics: () => Promise<SystemDiagnostics>
  detectOffice: () => Promise<SystemDiagnostics>

  listModels: () => Promise<WhisperModelInfo[]>
  downloadModel: (modelId: WhisperModelId) => Promise<void>
  cancelModelDownload: (modelId: WhisperModelId) => Promise<void>
  deleteModel: (modelId: WhisperModelId) => Promise<void>
  onModelProgress: (cb: (models: WhisperModelInfo[]) => void) => () => void

  getTranscriptionByJob: (jobId: string) => Promise<TranscriptionResult | null>
  saveTranscriptionEdits: (id: string, segments: TranscriptionSegment[]) => Promise<TranscriptionResult | null>
  exportTranscription: (
    id: string,
    format: 'txt' | 'srt' | 'vtt',
    targetPath?: string
  ) => Promise<string>

  getUpdateState: () => Promise<UpdateState>
  checkForUpdates: () => Promise<UpdateState>
  downloadUpdate: () => Promise<void>
  installUpdate: () => Promise<void>
  onUpdateState: (cb: (state: UpdateState) => void) => () => void
}

const api: OmniShiftApi = {
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  inspectFiles: (paths) => ipcRenderer.invoke(IPC_CHANNELS.FILES_INSPECT, paths),
  openFilesDialog: (options) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_FILES, options),
  selectFolderDialog: (defaultPath) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SELECT_FOLDER, defaultPath),
  saveFileDialog: (defaultPath, filters) =>
    ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_FILE, defaultPath, filters),
  openFolder: (folderPath) => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_FOLDER, folderPath),
  showInFolder: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.SHELL_SHOW_IN_FOLDER, filePath),
  openPath: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_PATH, filePath),

  enqueueJobs: (request) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_ENQUEUE, request),
  cancelJob: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_CANCEL, jobId),
  retryJob: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_RETRY, jobId),
  removeJob: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_REMOVE, jobId),
  clearFinishedJobs: () => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_CLEAR_FINISHED),
  listJobs: () => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_LIST),
  onQueueUpdated: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, jobs: ConversionJob[]) => cb(jobs)
    ipcRenderer.on(IPC_CHANNELS.QUEUE_UPDATED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.QUEUE_UPDATED, handler)
  },

  listHistory: (options) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_LIST, options),
  deleteHistory: (id) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE, id),
  clearHistory: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR),
  getHistoryStats: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_STATS),

  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  updateSettings: (patch) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch),
  getDiagnostics: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_DIAGNOSTICS),
  detectOffice: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_DETECT_OFFICE),

  listModels: () => ipcRenderer.invoke(IPC_CHANNELS.MODELS_LIST),
  downloadModel: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.MODELS_DOWNLOAD, modelId),
  cancelModelDownload: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.MODELS_CANCEL_DOWNLOAD, modelId),
  deleteModel: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.MODELS_DELETE, modelId),
  onModelProgress: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, models: WhisperModelInfo[]) => cb(models)
    ipcRenderer.on(IPC_CHANNELS.MODELS_PROGRESS, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MODELS_PROGRESS, handler)
  },

  getTranscriptionByJob: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_GET_BY_JOB, jobId),
  saveTranscriptionEdits: (id, segments) =>
    ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_SAVE_EDITS, id, segments),
  exportTranscription: (id, format, targetPath) =>
    ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_EXPORT, id, format, targetPath),

  getUpdateState: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_GET_STATE),
  checkForUpdates: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_CHECK),
  downloadUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_DOWNLOAD),
  installUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_INSTALL),
  onUpdateState: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, state: UpdateState) => cb(state)
    ipcRenderer.on(IPC_CHANNELS.UPDATER_UPDATED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.UPDATER_UPDATED, handler)
  }
}

contextBridge.exposeInMainWorld('omnishift', api)

