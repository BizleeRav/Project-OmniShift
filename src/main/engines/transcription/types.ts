import type { TranscriptionSegment, WhisperModelId } from '@shared/types'

export interface TranscriptionRequest {
  inputPath: string
  language: 'auto' | 'id' | 'en'
  modelId: WhisperModelId
  signal: AbortSignal
  onProgress: (percent: number, stage: string) => void
}

export interface TranscriptionProvider {
  readonly id: string
  readonly isLocal: boolean
  transcribe(request: TranscriptionRequest): Promise<{
    detectedLanguage: string
    segments: TranscriptionSegment[]
    fullText: string
  }>
}

