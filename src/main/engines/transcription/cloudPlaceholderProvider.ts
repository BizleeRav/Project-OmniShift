import type { TranscriptionProvider, TranscriptionRequest } from './types'

/**
 * Extensible adapter slot for optional future cloud transcription APIs
 * (e.g., OpenAI Whisper API, Groq Whisper, Deepgram).
 * Kept strictly opt-in; never invoked unless explicitly configured by the user.
 */
export class CloudTranscriptionProvider implements TranscriptionProvider {
  readonly id = 'cloud-future'
  readonly isLocal = false
  private providerName: 'none' | 'openai' | 'groq'
  private apiKey: string | null

  constructor(providerName: 'none' | 'openai' | 'groq', apiKey: string | null) {
    this.providerName = providerName
    this.apiKey = apiKey
  }

  async transcribe(_request: TranscriptionRequest): Promise<never> {
    if (this.providerName === 'none' || !this.apiKey) {
      throw new Error(
        'Cloud transcription is optional and not configured. Select Local Whisper or add a cloud provider API key in Settings when enabled.'
      )
    }
    throw new Error(
      `Cloud provider "${this.providerName}" adapter is ready for future API integration. Please use Local Whisper for offline transcription.`
    )
  }
}

