import { create } from 'zustand'
import type {
  AppSettings,
  ConversionJob,
  HistoryRecord,
  HistoryStats,
  InspectedFile,
  NavSection,
  SystemDiagnostics,
  ToolKind,
  UpdateState,
  WhisperModelInfo
} from '@shared/types'

interface AppState {
  activeSection: NavSection
  setActiveSection: (section: NavSection) => void

  settings: AppSettings
  diagnostics: SystemDiagnostics | null
  jobs: ConversionJob[]
  history: HistoryRecord[]
  stats: HistoryStats | null
  models: WhisperModelInfo[]
  updateState: UpdateState
  queueDrawerOpen: boolean
  setQueueDrawerOpen: (open: boolean) => void

  toolFiles: Record<ToolKind, InspectedFile[]>
  toolOutputDirs: Record<ToolKind, string>
  activeTranscriptJobId: string | null
  setActiveTranscriptJobId: (jobId: string | null) => void

  addFilesToTool: (tool: ToolKind, files: InspectedFile[]) => void
  removeFileFromTool: (tool: ToolKind, filePath: string) => void
  clearFilesFromTool: (tool: ToolKind) => void
  setToolOutputDir: (tool: ToolKind, dir: string) => void

  bootstrap: () => Promise<void>
  refreshHistory: () => Promise<void>
  refreshDiagnostics: () => Promise<void>
  refreshModels: () => Promise<void>
  updateSettings: (patch: Partial<AppSettings> & { cloudApiKeyPlain?: string }) => Promise<void>
  setJobs: (jobs: ConversionJob[]) => void
  setModels: (models: WhisperModelInfo[]) => void
  setUpdateState: (updateState: UpdateState) => void
}

const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  outputMode: 'same-as-source',
  customOutputDir: '',
  conflictResolution: 'rename',
  maxConcurrentJobs: 2,
  libreOfficePath: '',
  preferMsOfficeForPdf: true,
  cloudProvider: 'none',
  cloudApiKeyConfigured: false
}

const EMPTY_TOOL_FILES: Record<ToolKind, InspectedFile[]> = {
  video: [],
  image: [],
  document: [],
  audio: [],
  'extract-audio': [],
  transcribe: []
}

const EMPTY_OUTPUT_DIRS: Record<ToolKind, string> = {
  video: '',
  image: '',
  document: '',
  audio: '',
  'extract-audio': '',
  transcribe: ''
}

export const useAppStore = create<AppState>((set, get) => ({
  activeSection: 'home',
  setActiveSection: (section) => set({ activeSection: section }),

  settings: DEFAULT_SETTINGS,
  diagnostics: null,
  jobs: [],
  history: [],
  stats: null,
  models: [],
  updateState: {
    currentVersion: '1.0.2',
    status: 'idle',
    downloadPercent: 0
  },
  queueDrawerOpen: false,
  setQueueDrawerOpen: (open) => set({ queueDrawerOpen: open }),

  toolFiles: EMPTY_TOOL_FILES,
  toolOutputDirs: EMPTY_OUTPUT_DIRS,
  activeTranscriptJobId: null,
  setActiveTranscriptJobId: (jobId) => set({ activeTranscriptJobId: jobId }),

  addFilesToTool: (tool, files) =>
    set((state) => {
      const existing = state.toolFiles[tool]
      const existingPaths = new Set(existing.map((f) => f.path.toLowerCase()))
      const fresh = files.filter((f) => !existingPaths.has(f.path.toLowerCase()))
      return {
        toolFiles: {
          ...state.toolFiles,
          [tool]: [...existing, ...fresh]
        }
      }
    }),

  removeFileFromTool: (tool, filePath) =>
    set((state) => ({
      toolFiles: {
        ...state.toolFiles,
        [tool]: state.toolFiles[tool].filter((f) => f.path !== filePath)
      }
    })),

  clearFilesFromTool: (tool) =>
    set((state) => ({
      toolFiles: {
        ...state.toolFiles,
        [tool]: []
      }
    })),

  setToolOutputDir: (tool, dir) =>
    set((state) => ({
      toolOutputDirs: {
        ...state.toolOutputDirs,
        [tool]: dir
      }
    })),

  bootstrap: async () => {
    const [settings, diagnostics, jobs, history, stats, models, updateState] = await Promise.all([
      window.omnishift.getSettings(),
      window.omnishift.getDiagnostics(),
      window.omnishift.listJobs(),
      window.omnishift.listHistory({ limit: 100 }),
      window.omnishift.getHistoryStats(),
      window.omnishift.listModels(),
      window.omnishift.getUpdateState()
    ])
    set({ settings, diagnostics, jobs, history, stats, models, updateState })
  },

  refreshHistory: async () => {
    const [history, stats] = await Promise.all([
      window.omnishift.listHistory({ limit: 150 }),
      window.omnishift.getHistoryStats()
    ])
    set({ history, stats })
  },

  refreshDiagnostics: async () => {
    const diagnostics = await window.omnishift.detectOffice()
    set({ diagnostics })
  },

  refreshModels: async () => {
    const models = await window.omnishift.listModels()
    set({ models })
  },

  updateSettings: async (patch) => {
    const updated = await window.omnishift.updateSettings(patch)
    set({ settings: updated })
    if (patch.libreOfficePath !== undefined) {
      await get().refreshDiagnostics()
    }
  },

  setJobs: (jobs) => set({ jobs }),
  setModels: (models) => set({ models }),
  setUpdateState: (updateState) => set({ updateState })
}))

