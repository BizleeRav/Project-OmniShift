import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawn } from 'child_process'
import { createRequire } from 'module'
import { utilityProcess } from 'electron'
import type { TranscriptionSegment } from '@shared/types'
import { formatFfmpegError, getFfmpegPath, parseFfmpegTimeUs, probeMedia } from '../mediaProbe'
import { WhisperModelManager } from './modelManager'
import type { TranscriptionProvider, TranscriptionRequest } from './types'

const require = createRequire(import.meta.url)

function parseTimestampToMs(raw: string): number {
  const cleaned = raw.trim().replace(',', '.')
  const match = cleaned.match(/^(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/)
  if (!match) return 0
  const hrs = Number(match[1])
  const mins = Number(match[2])
  const secs = Number(match[3])
  const msStr = (match[4] ?? '0').padEnd(3, '0')
  const ms = Number(msStr)
  return hrs * 3600000 + mins * 60000 + secs * 1000 + ms
}

function normalizeTranscriptionOutput(raw: unknown): TranscriptionSegment[] {
  if (!Array.isArray(raw)) return []
  const segments: TranscriptionSegment[] = []

  raw.forEach((item, index) => {
    if (Array.isArray(item) && item.length >= 3) {
      const startMs = parseTimestampToMs(String(item[0]))
      const endMs = Math.max(startMs, parseTimestampToMs(String(item[1])))
      const text = String(item[2]).trim()
      if (text) {
        segments.push({ id: index + 1, startMs, endMs, text })
      }
    } else if (typeof item === 'string' && item.trim()) {
      segments.push({ id: index + 1, startMs: index * 3000, endMs: (index + 1) * 3000, text: item.trim() })
    }
  })

  return segments
}

async function prepareWhisperWav(params: {
  inputPath: string
  wavPath: string
  signal: AbortSignal
  onProgress: (pct: number) => void
}): Promise<void> {
  const ffmpegPath = getFfmpegPath()
  if (!ffmpegPath) {
    throw new Error('FFmpeg binary is required to prepare audio for transcription.')
  }

  const meta = await probeMedia(params.inputPath).catch(() => null)
  const totalDurationUs = meta?.duration ? meta.duration * 1_000_000 : 0

  const args = [
    '-y',
    '-i',
    params.inputPath,
    '-vn',
    '-ar',
    '16000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    '-progress',
    'pipe:1',
    '-nostats',
    params.wavPath
  ]

  await new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true, shell: false })
    const stderrLines: string[] = []
    let stdoutBuf = ''
    let aborted = false

    const onAbort = (): void => {
      aborted = true
      child.kill('SIGTERM')
    }
    params.signal.addEventListener('abort', onAbort, { once: true })

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBuf += chunk.toString('utf8')
      const lines = stdoutBuf.split(/\r?\n/)
      stdoutBuf = lines.pop() ?? ''
      for (const line of lines) {
        const outUs = parseFfmpegTimeUs(line)
        if (outUs !== null && totalDurationUs > 0) {
          params.onProgress(Math.min(25, Math.max(2, Math.round((outUs / totalDurationUs) * 25))))
        }
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      stderrLines.push(...chunk.toString('utf8').split(/\r?\n/))
      if (stderrLines.length > 30) stderrLines.splice(0, stderrLines.length - 30)
    })

    child.on('error', (err) => {
      params.signal.removeEventListener('abort', onAbort)
      reject(err)
    })

    child.on('close', (code) => {
      params.signal.removeEventListener('abort', onAbort)
      if (aborted) {
        reject(new Error('CANCELLED'))
        return
      }
      if (code === 0) {
        resolve()
      } else {
        reject(new Error(formatFfmpegError(stderrLines)))
      }
    })
  })
}

export class LocalWhisperProvider implements TranscriptionProvider {
  readonly id = 'local-whisper'
  readonly isLocal = true
  private modelManager: WhisperModelManager

  constructor(modelManager: WhisperModelManager) {
    this.modelManager = modelManager
  }

  async transcribe(request: TranscriptionRequest): Promise<{
    detectedLanguage: string
    segments: TranscriptionSegment[]
    fullText: string
  }> {
    if (!this.modelManager.isModelDownloaded(request.modelId)) {
      throw new Error(
        `Whisper model "${request.modelId}" is not downloaded yet. Please download it in the Transcribe page first.`
      )
    }

    const modelPath = this.modelManager.getModelPath(request.modelId)
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnishift-whisper-'))
    const wavPath = path.join(tempDir, 'input_16k.wav')

    try {
      request.onProgress(2, 'Preparing 16kHz mono audio')
      await prepareWhisperWav({
        inputPath: request.inputPath,
        wavPath,
        signal: request.signal,
        onProgress: (pct) => request.onProgress(pct, 'Preparing 16kHz mono audio')
      })

      if (request.signal.aborted) {
        throw new Error('CANCELLED')
      }

      request.onProgress(28, 'Running local Whisper transcription')

      const workerScript = path.join(__dirname, 'whisperWorker.js')
      let rawResult: { transcription?: unknown[] }

      if (typeof utilityProcess?.fork === 'function' && fs.existsSync(workerScript)) {
        rawResult = await new Promise<{ transcription?: unknown[] }>((resolve, reject) => {
          const child = utilityProcess.fork(workerScript)
          let settled = false

          const onAbort = (): void => {
            if (!settled) {
              settled = true
              child.kill()
              reject(new Error('CANCELLED'))
            }
          }
          request.signal.addEventListener('abort', onAbort, { once: true })

          child.on('message', (msg: { type: string; value?: number; result?: { transcription?: unknown[] }; message?: string }) => {
            if (msg.type === 'progress' && typeof msg.value === 'number') {
              const mapped = 28 + Math.round((Math.min(100, Math.max(0, msg.value)) / 100) * 68)
              request.onProgress(mapped, 'Transcribing speech locally')
            } else if (msg.type === 'done') {
              settled = true
              request.signal.removeEventListener('abort', onAbort)
              child.kill()
              resolve(msg.result ?? { transcription: [] })
            } else if (msg.type === 'error') {
              settled = true
              request.signal.removeEventListener('abort', onAbort)
              child.kill()
              reject(new Error(msg.message || 'Whisper transcription failed.'))
            }
          })

          child.on('exit', (code) => {
            if (!settled) {
              settled = true
              request.signal.removeEventListener('abort', onAbort)
              reject(new Error(`Whisper worker exited unexpectedly (code ${code}).`))
            }
          })

          child.postMessage({
            wavPath,
            modelPath,
            language: request.language
          })
        })
      } else {
        // Fallback for non-Electron CLI test runners
        const resolved = require
          .resolve('@kutalia/whisper-node-addon')
          .replace('app.asar', 'app.asar.unpacked')
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const whisper = require(resolved) as {
          transcribe: (opts: Record<string, unknown>) => Promise<{ transcription?: unknown[] }>
        }
        rawResult = await whisper.transcribe({
          fname_inp: wavPath,
          model: modelPath,
          language: request.language,
          translate: false,
          no_prints: true,
          no_timestamps: false,
          use_gpu: true,
          progress_callback: (p: number) => {
            const mapped = 28 + Math.round((Math.min(100, Math.max(0, p)) / 100) * 68)
            request.onProgress(mapped, 'Transcribing speech locally')
          }
        })
      }

      const segments = normalizeTranscriptionOutput(rawResult?.transcription)
      const fullText = segments.map((s) => s.text).join('\n')
      request.onProgress(100, 'Completed')

      return {
        detectedLanguage: request.language,
        segments,
        fullText
      }
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  }
}

