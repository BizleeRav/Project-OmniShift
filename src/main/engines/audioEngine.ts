import { spawn } from 'child_process'
import type { AudioOptions, ExtractAudioOptions } from '@shared/types'
import {
  ensureParentDir,
  formatFfmpegError,
  getFfmpegPath,
  parseFfmpegTimeUs,
  probeMedia
} from './mediaProbe'

function buildAudioEncodingArgs(options: AudioOptions): string[] {
  const args: string[] = []

  if (options.sampleRate !== 'original') {
    args.push('-ar', options.sampleRate)
  }
  if (options.channels === 'mono') {
    args.push('-ac', '1')
  } else if (options.channels === 'stereo') {
    args.push('-ac', '2')
  }

  const bitrate = options.bitrate === 'lossless' ? '320k' : options.bitrate

  switch (options.format) {
    case 'mp3':
      args.push('-c:a', 'libmp3lame', '-b:a', bitrate)
      break
    case 'wav':
      args.push('-c:a', 'pcm_s16le')
      break
    case 'flac':
      args.push('-c:a', 'flac', '-compression_level', '5')
      break
    case 'aac':
      args.push('-c:a', 'aac', '-b:a', bitrate, '-f', 'adts')
      break
    case 'm4a':
      args.push('-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart')
      break
    case 'ogg':
      args.push('-c:a', 'libvorbis', '-b:a', bitrate)
      break
  }

  return args
}

export async function runAudioConversion(params: {
  inputPath: string
  outputPath: string
  options: AudioOptions | ExtractAudioOptions
  extractFromVideo?: boolean
  signal: AbortSignal
  onProgress: (percent: number, stage?: string) => void
}): Promise<void> {
  const ffmpegPath = getFfmpegPath()
  if (!ffmpegPath) {
    throw new Error('FFmpeg binary is not available.')
  }

  ensureParentDir(params.outputPath)
  const meta = await probeMedia(params.inputPath).catch(() => null)

  if (meta && meta.hasAudio === false) {
    throw new Error('The selected file does not contain an audio stream.')
  }

  const trimOpts = 'trimEnabled' in params.options ? params.options : null
  const trimActive = Boolean(trimOpts?.trimEnabled)
  const startSec = trimActive && trimOpts ? Math.max(0, trimOpts.startTimeSec || 0) : 0
  const endSec =
    trimActive && trimOpts && typeof trimOpts.endTimeSec === 'number' && trimOpts.endTimeSec > startSec
      ? trimOpts.endTimeSec
      : undefined

  let expectedDurationSec = meta?.duration ?? 0
  if (trimActive) {
    if (endSec !== undefined) {
      expectedDurationSec = Math.max(0.5, endSec - startSec)
    } else if (expectedDurationSec > startSec) {
      expectedDurationSec = expectedDurationSec - startSec
    }
  }
  const totalDurationUs = expectedDurationSec * 1_000_000

  const args: string[] = ['-y']
  if (trimActive && startSec > 0) {
    args.push('-ss', String(startSec))
  }
  args.push('-i', params.inputPath)
  if (trimActive && endSec !== undefined) {
    args.push('-t', String(endSec - startSec))
  }

  if (params.extractFromVideo) {
    args.push('-vn')
  } else {
    // Drop embedded album-art video streams when converting audio -> non-MP4 audio formats
    args.push('-vn')
  }

  args.push(...buildAudioEncodingArgs(params.options))
  args.push('-progress', 'pipe:1', '-nostats', params.outputPath)

  params.onProgress(1, params.extractFromVideo ? 'Extracting audio' : 'Converting audio')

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
        const outTimeUs = parseFfmpegTimeUs(line)
        if (outTimeUs !== null && totalDurationUs > 0) {
          const pct = Math.min(99, Math.max(1, Math.round((outTimeUs / totalDurationUs) * 100)))
          params.onProgress(pct, params.extractFromVideo ? 'Extracting audio' : 'Converting audio')
        } else if (line.trim() === 'progress=end') {
          params.onProgress(100, 'Completed')
        }
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      stderrLines.push(...chunk.toString('utf8').split(/\r?\n/))
      if (stderrLines.length > 40) {
        stderrLines.splice(0, stderrLines.length - 40)
      }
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
        params.onProgress(100, 'Completed')
        resolve()
      } else {
        reject(new Error(formatFfmpegError(stderrLines)))
      }
    })
  })
}

