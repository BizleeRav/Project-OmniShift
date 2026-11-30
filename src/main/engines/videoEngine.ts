import { spawn } from 'child_process'
import type { VideoOptions } from '@shared/types'
import {
  ensureParentDir,
  formatFfmpegError,
  getFfmpegPath,
  parseFfmpegTimeUs,
  probeMedia
} from './mediaProbe'

const CRF_MAP: Record<VideoOptions['qualityPreset'], string> = {
  high: '18',
  balanced: '23',
  compact: '28',
  tiny: '32'
}

function getVideoCodecArgs(options: VideoOptions): string[] {
  if (options.codec === 'copy') {
    return ['-c:v', 'copy']
  }

  const targetFormat = options.format
  // WebM requires VP9/VP8/AV1; fallback smoothly if user chose H264/H265 with WebM
  const effectiveCodec =
    targetFormat === 'webm' && options.codec !== 'vp9' ? 'vp9' : options.codec

  const crf = CRF_MAP[options.qualityPreset] ?? '23'

  if (effectiveCodec === 'vp9') {
    return [
      '-c:v',
      'libvpx-vp9',
      '-crf',
      String(Number(crf) + 6),
      '-b:v',
      '0',
      '-row-mt',
      '1',
      '-deadline',
      'good',
      '-cpu-used',
      '2',
      '-pix_fmt',
      'yuv420p'
    ]
  }

  if (effectiveCodec === 'h265') {
    const args = [
      '-c:v',
      'libx265',
      '-crf',
      String(Math.min(Number(crf) + 2, 36)),
      '-preset',
      'medium',
      '-pix_fmt',
      'yuv420p'
    ]
    if (targetFormat === 'mp4' || targetFormat === 'mov') {
      args.push('-tag:v', 'hvc1')
    }
    return args
  }

  return [
    '-c:v',
    'libx264',
    '-crf',
    crf,
    '-preset',
    'medium',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart'
  ]
}

function getAudioArgs(options: VideoOptions): string[] {
  if (options.audioBitrate === 'mute') {
    return ['-an']
  }
  if (options.audioBitrate === 'copy' && options.format !== 'webm') {
    return ['-c:a', 'copy']
  }
  if (options.format === 'webm') {
    const bitrate = options.audioBitrate === 'copy' ? '192k' : options.audioBitrate
    return ['-c:a', 'libopus', '-b:a', bitrate]
  }
  const bitrate = options.audioBitrate === 'copy' ? '192k' : options.audioBitrate
  return ['-c:a', 'aac', '-b:a', bitrate]
}

export async function runVideoConversion(params: {
  inputPath: string
  outputPath: string
  options: VideoOptions
  signal: AbortSignal
  onProgress: (percent: number, stage?: string) => void
}): Promise<void> {
  const ffmpegPath = getFfmpegPath()
  if (!ffmpegPath) {
    throw new Error('FFmpeg binary is not available.')
  }

  ensureParentDir(params.outputPath)
  const meta = await probeMedia(params.inputPath).catch(() => null)
  const totalDurationUs = meta?.duration ? meta.duration * 1_000_000 : 0

  const args: string[] = ['-y', '-i', params.inputPath]

  // Apply resolution filter only when re-encoding video
  if (params.options.codec !== 'copy' && params.options.resolution !== 'original') {
    const [maxW, maxH] = params.options.resolution.split('x').map(Number)
    if (maxW > 0 && maxH > 0) {
      args.push(
        '-vf',
        `scale='min(${maxW},iw)':'min(${maxH},ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2`
      )
    }
  } else if (params.options.codec !== 'copy') {
    // Ensure even dimensions for yuv420p compatibility
    args.push('-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2')
  }

  args.push(...getVideoCodecArgs(params.options))
  args.push(...getAudioArgs(params.options))
  args.push('-progress', 'pipe:1', '-nostats', params.outputPath)

  params.onProgress(1, 'Converting video')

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
          params.onProgress(pct, 'Converting video')
        } else if (line.trim() === 'progress=end') {
          params.onProgress(100, 'Finalizing')
        }
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8')
      stderrLines.push(...text.split(/\r?\n/))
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

