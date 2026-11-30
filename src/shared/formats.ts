import type { ToolKind } from './types'

export const VIDEO_EXTENSIONS = ['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v', 'flv', 'wmv']
export const IMAGE_EXTENSIONS = ['heic', 'heif', 'jpg', 'jpeg', 'png', 'webp', 'avif', 'tiff', 'tif', 'bmp', 'gif']
export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'aiff']
export const DOCUMENT_EXTENSIONS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'txt', 'md', 'csv', 'html', 'rtf', 'odt', 'ods', 'odp']

export function getExtension(filePath: string): string {
  const clean = filePath.split('?')[0].split('#')[0]
  const idx = clean.lastIndexOf('.')
  if (idx === -1) return ''
  return clean.slice(idx + 1).toLowerCase()
}

export function suggestToolForExtension(ext: string): ToolKind | null {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (VIDEO_EXTENSIONS.includes(normalized)) return 'video'
  if (IMAGE_EXTENSIONS.includes(normalized)) return 'image'
  if (AUDIO_EXTENSIONS.includes(normalized)) return 'audio'
  if (DOCUMENT_EXTENSIONS.includes(normalized)) return 'document'
  return null
}

export function getSupportedDocumentTargets(ext: string): Array<'pdf' | 'docx' | 'txt' | 'html' | 'csv' | 'json' | 'xlsx'> {
  const e = ext.replace(/^\./, '').toLowerCase()
  if (e === 'pdf') return ['docx', 'txt', 'html']
  if (e === 'docx') return ['pdf', 'html', 'txt']
  if (e === 'doc') return ['pdf', 'docx', 'html', 'txt']
  if (e === 'xlsx' || e === 'xls') return ['pdf', 'csv', 'json', 'html']
  if (e === 'pptx' || e === 'ppt') return ['pdf']
  if (e === 'csv') return ['xlsx', 'json', 'html']
  if (e === 'txt' || e === 'md') return ['pdf', 'docx', 'html']
  if (e === 'rtf' || e === 'odt') return ['pdf', 'docx']
  if (e === 'ods' || e === 'odp') return ['pdf']
  if (e === 'html' || e === 'htm') return ['pdf', 'docx', 'txt']
  if (IMAGE_EXTENSIONS.includes(e)) return ['pdf']
  return ['pdf', 'txt']
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / Math.pow(1024, i)
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '00:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatTimestampMs(ms: number, separator: ',' | '.' = ','): string {
  const clamped = Math.max(0, Math.floor(ms))
  const hours = Math.floor(clamped / 3600000)
  const minutes = Math.floor((clamped % 3600000) / 60000)
  const seconds = Math.floor((clamped % 60000) / 1000)
  const millis = clamped % 1000
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}${separator}${String(millis).padStart(3, '0')}`
}

