import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawn } from 'child_process'
import type { TranscriptionSegment } from '@shared/types'
import { formatFfmpegError, getFfmpegPath, parseFfmpegTimeUs, probeMedia } from '../mediaProbe'
import { WhisperModelManager } from './modelManager'
import type { TranscriptionProvider, TranscriptionRequest } from './types'

export function getWhisperCliPath(): string {
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'whisper', 'whisper-cli.exe') : '',
    path.resolve('resources', 'whisper', 'whisper-cli.exe'),
    path.join(__dirname, '../../resources/whisper/whisper-cli.exe')
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate
    }
  }
  return ''
}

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

interface WhisperJsonEntry {
  timestamps?: { from?: string; to?: string }
  offsets?: { from?: number; to?: number }
  text?: string
}

interface WhisperJsonResult {
  result?: { language?: string }
  transcription?: WhisperJsonEntry[]
}

function normalizeWhisperJson(data: WhisperJsonResult): TranscriptionSegment[] {
  if (!Array.isArray(data.transcription)) return []
  const segments: TranscriptionSegment[] = []

  data.transcription.forEach((entry, index) => {
    const text = (entry.text ?? '').trim()
    if (!text) return

    const startMs =
      typeof entry.offsets?.from === 'number' && Number.isFinite(entry.offsets.from)
        ? Math.max(0, entry.offsets.from)
        : parseTimestampToMs(entry.timestamps?.from ?? '00:00:00.000')

    const endMsRaw =
      typeof entry.offsets?.to === 'number' && Number.isFinite(entry.offsets.to)
        ? Math.max(0, entry.offsets.to)
        : parseTimestampToMs(entry.timestamps?.to ?? '00:00:00.000')

    segments.push({
      id: segments.length + 1,
      startMs,
      endMs: Math.max(startMs, endMsRaw || (index + 1) * 3000),
      text
    })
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
    const cliPath = getWhisperCliPath()
    if (!cliPath) {
      throw new Error(
        'Local Whisper engine (whisper-cli.exe) was not found. Reinstall OmniShift or run ensure-whisper-cli.'
      )
    }

    if (!this.modelManager.isModelDownloaded(request.modelId)) {
      throw new Error(
        `Whisper model "${request.modelId}" is not downloaded yet. Please download it in the Transcribe page first.`
      )
    }

    const modelPath = this.modelManager.getModelPath(request.modelId)
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnishift-whisper-'))
    const wavPath = path.join(tempDir, 'input_16k.wav')
    const outBase = path.join(tempDir, 'transcript')
    const jsonOutPath = `${outBase}.json`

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

      const threads = Math.max(2, Math.min(8, Math.floor(os.cpus().length * 0.75)))
      const cliArgs = [
        '-m',
        modelPath,
        '-f',
        wavPath,
        '-l',
        request.language,
        '-t',
        String(threads),
        '-oj',
        '-of',
        outBase,
        '-pp'
      ]

      await new Promise<void>((resolve, reject) => {
        const child = spawn(cliPath, cliArgs, {
          cwd: path.dirname(cliPath),
          windowsHide: true,
          shell: false
        })

        const stderrLines: string[] = []
        let stderrBuf = ''
        let aborted = false

        const onAbort = (): void => {
          aborted = true
          child.kill('SIGTERM')
        }
        request.signal.addEventListener('abort', onAbort, { once: true })

        child.stderr.on('data', (chunk: Buffer) => {
          const text = chunk.toString('utf8')
          stderrBuf += text
          const lines = stderrBuf.split(/\r?\n/)
          stderrBuf = lines.pop() ?? ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (trimmed) {
              stderrLines.push(trimmed)
              if (stderrLines.length > 30) stderrLines.shift()
            }
            const match = line.match(/progress\s*=\s*(\d+)%/i)
            if (match) {
              const pct = Number(match[1])
              if (Number.isFinite(pct)) {
                const mapped = 28 + Math.round((Math.min(100, Math.max(0, pct)) / 100) * 68)
                request.onProgress(mapped, 'Transcribing speech locally')
              }
            }
          }
        })

        child.on('error', (err) => {
          request.signal.removeEventListener('abort', onAbort)
          reject(err)
        })

        child.on('close', (code) => {
          request.signal.removeEventListener('abort', onAbort)
          if (aborted) {
            reject(new Error('CANCELLED'))
            return
          }
          if (code === 0 && fs.existsSync(jsonOutPath)) {
            resolve()
            return
          }
          if (code === 3221225781 || code === -1073741515) {
            reject(
              new Error(
                'Missing Microsoft Visual C++ 2015-2022 Redistributable (x64). Please install VC++ Redistributable from Microsoft to run local Whisper.'
              )
            )
            return
          }
          const detail = stderrLines.slice(-4).join(' | ')
          reject(new Error(detail || `Whisper transcription failed (exit code ${code}).`))
        })
      })

      const rawJson = JSON.parse(fs.readFileSync(jsonOutPath, 'utf8')) as WhisperJsonResult
      const segments = normalizeWhisperJson(rawJson)
      const fullText = segments.map((s) => s.text).join('\n')
      const detectedLanguage = rawJson.result?.language || request.language

      request.onProgress(100, 'Completed')
      return {
        detectedLanguage,
        segments,
        fullText
      }
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  }
}
