import fs from 'fs'
import path from 'path'
import { execFile } from 'child_process'
import ffmpegStatic from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'
import type { InspectedFile } from '@shared/types'

function resolveUnpackedBinary(binPath: string | null | undefined): string {
  if (!binPath) return ''
  const unpacked = binPath.replace('app.asar', 'app.asar.unpacked')
  if (fs.existsSync(unpacked)) return unpacked
  if (fs.existsSync(binPath)) return binPath
  return ''
}

export function getFfmpegPath(): string {
  return resolveUnpackedBinary(ffmpegStatic)
}

export function getFfprobePath(): string {
  return resolveUnpackedBinary(ffprobeStatic?.path)
}

export async function probeMedia(filePath: string): Promise<NonNullable<InspectedFile['media']>> {
  const ffprobePath = getFfprobePath()
  if (!ffprobePath) {
    throw new Error('FFprobe binary is unavailable.')
  }

  return new Promise((resolve, reject) => {
    execFile(
      ffprobePath,
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { windowsHide: true, timeout: 15000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err) {
          reject(err)
          return
        }
        try {
          const parsed = JSON.parse(stdout) as {
            format?: { duration?: string; bit_rate?: string }
            streams?: Array<{
              codec_type?: string
              codec_name?: string
              width?: number
              height?: number
              sample_rate?: string
              channels?: number
            }>
          }

          const streams = parsed.streams ?? []
          const videoStream = streams.find((s) => s.codec_type === 'video' && s.codec_name !== 'mjpeg')
          const audioStream = streams.find((s) => s.codec_type === 'audio')

          const duration = parsed.format?.duration ? Number(parsed.format.duration) : undefined
          const bitrate = parsed.format?.bit_rate ? Number(parsed.format.bit_rate) : undefined

          resolve({
            duration: duration && Number.isFinite(duration) ? duration : undefined,
            width: videoStream?.width,
            height: videoStream?.height,
            codec: videoStream?.codec_name,
            audioCodec: audioStream?.codec_name,
            bitrate: bitrate && Number.isFinite(bitrate) ? bitrate : undefined,
            sampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) : undefined,
            channels: audioStream?.channels,
            hasVideo: Boolean(videoStream),
            hasAudio: Boolean(audioStream)
          })
        } catch (parseErr) {
          reject(parseErr)
        }
      }
    )
  })
}

export function formatFfmpegError(stderrLines: string[]): string {
  const meaningful = stderrLines
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('frame=') && !line.startsWith('size='))
    .slice(-4)
  return meaningful.length > 0 ? meaningful.join(' | ') : 'Media processing failed.'
}

export function parseFfmpegTimeUs(line: string): number | null {
  if (line.startsWith('out_time_us=')) {
    const val = Number(line.slice('out_time_us='.length).trim())
    return Number.isFinite(val) && val >= 0 ? val : null
  }
  if (line.startsWith('out_time_ms=')) {
    const val = Number(line.slice('out_time_ms='.length).trim())
    return Number.isFinite(val) && val >= 0 ? val : null
  }
  return null
}

export function ensureParentDir(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
}

