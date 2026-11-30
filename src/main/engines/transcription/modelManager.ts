import fs from 'fs'
import path from 'path'
import { pipeline } from 'stream/promises'
import { Transform } from 'stream'
import type { WhisperModelId, WhisperModelInfo } from '@shared/types'

interface ModelCatalogItem {
  id: WhisperModelId
  name: string
  fileName: string
  sizeBytes: number
  sizeLabel: string
  speedLabel: string
  accuracyLabel: string
  url: string
}

const MODEL_CATALOG: ModelCatalogItem[] = [
  {
    id: 'tiny',
    name: 'Whisper Tiny (Multilingual)',
    fileName: 'ggml-tiny.bin',
    sizeBytes: 77_691_713,
    sizeLabel: '75 MB',
    speedLabel: 'Very Fast',
    accuracyLabel: 'Basic',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin'
  },
  {
    id: 'base',
    name: 'Whisper Base (Multilingual)',
    fileName: 'ggml-base.bin',
    sizeBytes: 147_951_465,
    sizeLabel: '142 MB',
    speedLabel: 'Fast',
    accuracyLabel: 'Balanced',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin'
  },
  {
    id: 'small',
    name: 'Whisper Small (Multilingual)',
    fileName: 'ggml-small.bin',
    sizeBytes: 487_601_967,
    sizeLabel: '466 MB',
    speedLabel: 'Moderate',
    accuracyLabel: 'High',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin'
  },
  {
    id: 'medium',
    name: 'Whisper Medium (Multilingual)',
    fileName: 'ggml-medium.bin',
    sizeBytes: 1_533_774_781,
    sizeLabel: '1.5 GB',
    speedLabel: 'Slower (High RAM)',
    accuracyLabel: 'Studio',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin'
  }
]

interface DownloadState {
  controller: AbortController
  progress: number
  downloadedBytes: number
  totalBytes: number
}

export class WhisperModelManager {
  private modelsDir: string
  private activeDownloads = new Map<WhisperModelId, DownloadState>()
  private onProgressListeners = new Set<(models: WhisperModelInfo[]) => void>()

  constructor(modelsDir: string) {
    this.modelsDir = modelsDir
    fs.mkdirSync(this.modelsDir, { recursive: true })
  }

  getModelsDir(): string {
    return this.modelsDir
  }

  subscribe(listener: (models: WhisperModelInfo[]) => void): () => void {
    this.onProgressListeners.add(listener)
    return () => this.onProgressListeners.delete(listener)
  }

  private emitProgress(): void {
    const snapshot = this.listModels()
    for (const listener of this.onProgressListeners) {
      listener(snapshot)
    }
  }

  getModelPath(modelId: WhisperModelId): string {
    const entry = MODEL_CATALOG.find((m) => m.id === modelId)
    if (!entry) {
      throw new Error(`Unknown Whisper model: ${modelId}`)
    }
    return path.join(this.modelsDir, entry.fileName)
  }

  isModelDownloaded(modelId: WhisperModelId): boolean {
    const filePath = this.getModelPath(modelId)
    if (!fs.existsSync(filePath)) return false
    try {
      const stat = fs.statSync(filePath)
      return stat.isFile() && stat.size > 10 * 1024 * 1024
    } catch {
      return false
    }
  }

  listModels(): WhisperModelInfo[] {
    return MODEL_CATALOG.map((item) => {
      const filePath = path.join(this.modelsDir, item.fileName)
      const downloaded = this.isModelDownloaded(item.id)
      const active = this.activeDownloads.get(item.id)
      let actualSize = item.sizeBytes
      if (downloaded) {
        try {
          actualSize = fs.statSync(filePath).size
        } catch {
          actualSize = item.sizeBytes
        }
      }
      return {
        ...item,
        sizeBytes: actualSize,
        downloaded,
        filePath,
        downloading: Boolean(active),
        downloadProgress: active ? active.progress : downloaded ? 100 : 0,
        downloadedBytes: active ? active.downloadedBytes : downloaded ? actualSize : 0
      }
    })
  }

  async downloadModel(modelId: WhisperModelId): Promise<void> {
    const entry = MODEL_CATALOG.find((m) => m.id === modelId)
    if (!entry) {
      throw new Error(`Unknown model ID: ${modelId}`)
    }
    if (this.activeDownloads.has(modelId)) {
      return
    }
    if (this.isModelDownloaded(modelId)) {
      this.emitProgress()
      return
    }

    fs.mkdirSync(this.modelsDir, { recursive: true })
    const finalPath = path.join(this.modelsDir, entry.fileName)
    const partPath = `${finalPath}.part`
    const controller = new AbortController()

    const state: DownloadState = {
      controller,
      progress: 0,
      downloadedBytes: 0,
      totalBytes: entry.sizeBytes
    }
    this.activeDownloads.set(modelId, state)
    this.emitProgress()

    try {
      const response = await fetch(entry.url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': 'OmniShift/1.0' }
      })

      if (!response.ok || !response.body) {
        throw new Error(`Model download failed (HTTP ${response.status}).`)
      }

      const contentLengthHeader = response.headers.get('content-length')
      const parsedTotal = contentLengthHeader ? Number(contentLengthHeader) : 0
      if (Number.isFinite(parsedTotal) && parsedTotal > 0) {
        state.totalBytes = parsedTotal
      }

      let lastEmit = 0
      const tracker = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          state.downloadedBytes += chunk.length
          state.progress = Math.min(
            99,
            Math.round((state.downloadedBytes / Math.max(1, state.totalBytes)) * 100)
          )
          const now = Date.now()
          if (now - lastEmit >= 180) {
            lastEmit = now
            // Emit outside sync hot path
            queueMicrotask(() => {
              // Checked below
            })
          }
          callback(null, chunk)
        }
      })

      const interval = setInterval(() => {
        this.emitProgress()
      }, 220)

      try {
        const writeStream = fs.createWriteStream(partPath)
        await pipeline(response.body as unknown as NodeJS.ReadableStream, tracker, writeStream)
      } finally {
        clearInterval(interval)
      }

      const stat = fs.statSync(partPath)
      if (stat.size < 10 * 1024 * 1024) {
        throw new Error('Downloaded model file appears incomplete or corrupted.')
      }

      if (fs.existsSync(finalPath)) {
        fs.unlinkSync(finalPath)
      }
      fs.renameSync(partPath, finalPath)
    } catch (err) {
      try {
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath)
      } catch {
        // Ignore cleanup failure
      }
      if ((err as Error)?.name === 'AbortError') {
        return
      }
      throw err
    } finally {
      this.activeDownloads.delete(modelId)
      this.emitProgress()
    }
  }

  cancelDownload(modelId: WhisperModelId): void {
    const active = this.activeDownloads.get(modelId)
    if (active) {
      active.controller.abort()
    }
  }

  deleteModel(modelId: WhisperModelId): void {
    this.cancelDownload(modelId)
    const filePath = this.getModelPath(modelId)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
    const partPath = `${filePath}.part`
    if (fs.existsSync(partPath)) {
      fs.unlinkSync(partPath)
    }
    this.emitProgress()
  }
}

