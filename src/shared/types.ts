export type NavSection =
  | 'home'
  | 'video'
  | 'image'
  | 'document'
  | 'audio'
  | 'extract-audio'
  | 'transcribe'
  | 'history'
  | 'settings'

export type ToolKind = 'video' | 'image' | 'document' | 'audio' | 'extract-audio' | 'transcribe'

export type LanguageCode = 'en' | 'id'

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled'

export interface InspectedFile {
  path: string
  name: string
  ext: string
  size: number
  directory: string
  suggestedTool: ToolKind | null
  media?: {
    duration?: number
    width?: number
    height?: number
    codec?: string
    audioCodec?: string
    bitrate?: number
    sampleRate?: number
    channels?: number
    hasAudio?: boolean
    hasVideo?: boolean
  }
  image?: {
    width?: number
    height?: number
    format?: string
    hasAlpha?: boolean
  }
  error?: string
}

export interface VideoOptions {
  format: 'mp4' | 'mov' | 'mkv' | 'avi' | 'webm'
  codec: 'h264' | 'h265' | 'vp9' | 'copy'
  resolution: 'original' | '3840x2160' | '1920x1080' | '1280x720' | '854x480'
  qualityPreset: 'high' | 'balanced' | 'compact' | 'tiny'
  audioBitrate: '128k' | '192k' | '256k' | 'copy' | 'mute'
}

export interface ImageOptions {
  format: 'jpg' | 'png' | 'webp' | 'avif' | 'tiff'
  quality: number // 10 - 100
  resizeMode: 'original' | 'max-width' | 'max-height' | 'exact' | 'percentage'
  width?: number
  height?: number
  percentage?: number
  maintainAspectRatio: boolean
  stripMetadata: boolean
}

export interface DocumentOptions {
  targetFormat: 'pdf' | 'docx' | 'txt' | 'html' | 'csv' | 'json' | 'xlsx'
}

export interface AudioOptions {
  format: 'mp3' | 'wav' | 'flac' | 'aac' | 'm4a' | 'ogg'
  bitrate: '96k' | '128k' | '192k' | '256k' | '320k' | 'lossless'
  sampleRate: 'original' | '44100' | '48000' | '96000'
  channels: 'original' | 'stereo' | 'mono'
}

export interface ExtractAudioOptions extends AudioOptions {
  trimEnabled: boolean
  startTimeSec: number
  endTimeSec?: number
}

export interface TranscribeOptions {
  provider: 'local-whisper' | 'cloud-future'
  modelId: WhisperModelId
  language: 'auto' | 'id' | 'en'
  exportFormats: Array<'txt' | 'srt' | 'vtt'>
  autoExport: boolean
}

export type ToolOptions =
  | VideoOptions
  | ImageOptions
  | DocumentOptions
  | AudioOptions
  | ExtractAudioOptions
  | TranscribeOptions

export interface EnqueueJobRequest {
  tool: ToolKind
  inputPaths: string[]
  outputDir: string
  options: ToolOptions
}

export interface ConversionJob {
  id: string
  tool: ToolKind
  inputPath: string
  inputName: string
  inputSize: number
  outputDir: string
  outputPath: string | null
  outputSize: number | null
  targetFormat: string
  options: ToolOptions
  status: JobStatus
  progress: number // 0 - 100
  stageMessage?: string
  error?: string
  createdAt: number
  startedAt?: number
  completedAt?: number
}

export interface HistoryRecord {
  id: string
  tool: ToolKind
  inputPath: string
  inputName: string
  inputSize: number
  outputPath: string
  outputSize: number
  targetFormat: string
  status: 'completed' | 'failed' | 'cancelled'
  error?: string
  durationMs: number
  createdAt: number
  transcriptionId?: string
}

export interface HistoryStats {
  totalCompleted: number
  totalFailed: number
  totalBytesSaved: number
  byTool: Record<ToolKind, number>
  recentDaily: Array<{ date: string; count: number }>
}

export interface AppSettings {
  language: LanguageCode
  outputMode: 'same-as-source' | 'custom'
  customOutputDir: string
  conflictResolution: 'rename' | 'overwrite'
  maxConcurrentJobs: number
  libreOfficePath: string
  preferMsOfficeForPdf: boolean
  cloudProvider: 'none' | 'openai' | 'groq'
  cloudApiKeyConfigured: boolean
}

export interface SystemDiagnostics {
  platform: string
  arch: string
  ffmpegAvailable: boolean
  ffmpegPath: string
  ffprobeAvailable: boolean
  sharpAvailable: boolean
  heicAvailable: boolean
  msOfficeAvailable: boolean
  msOfficeApps: { word: boolean; excel: boolean; powerpoint: boolean }
  libreOfficeAvailable: boolean
  libreOfficePath: string
  whisperAddonAvailable: boolean
  modelsDir: string
  defaultOutputDir: string
}

export type WhisperModelId = 'tiny' | 'base' | 'small' | 'medium'

export interface WhisperModelInfo {
  id: WhisperModelId
  name: string
  fileName: string
  sizeBytes: number
  sizeLabel: string
  speedLabel: string
  accuracyLabel: string
  url: string
  downloaded: boolean
  filePath: string
  downloading: boolean
  downloadProgress: number
  downloadedBytes: number
}

export interface TranscriptionSegment {
  id: number
  startMs: number
  endMs: number
  text: string
}

export interface TranscriptionResult {
  id: string
  jobId: string
  inputPath: string
  inputName: string
  language: string
  modelId: string
  segments: TranscriptionSegment[]
  fullText: string
  exportedPaths: string[]
  createdAt: number
  updatedAt: number
}

export interface UpdateState {
  currentVersion: string
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  latestVersion?: string
  releaseNotes?: string
  downloadPercent: number
  error?: string
}

