import fs from 'fs'
import path from 'path'

const RESERVED_WIN_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export function validateInputPath(rawPath: unknown): string {
  if (typeof rawPath !== 'string') {
    throw new Error('Invalid file path: expected string.')
  }
  const trimmed = rawPath.trim()
  if (!trimmed || trimmed.includes('\0')) {
    throw new Error('Invalid file path.')
  }
  if (trimmed.startsWith('\\\\.\\') || trimmed.startsWith('\\\\?\\')) {
    throw new Error('Device paths are not permitted.')
  }

  const resolved = path.resolve(trimmed)
  if (!path.isAbsolute(resolved)) {
    throw new Error('File path must be absolute.')
  }

  const baseName = path.basename(resolved, path.extname(resolved))
  if (RESERVED_WIN_NAMES.test(baseName)) {
    throw new Error('Reserved system filenames are not permitted.')
  }

  if (!fs.existsSync(resolved)) {
    throw new Error(`File does not exist: ${path.basename(resolved)}`)
  }

  const stat = fs.statSync(resolved)
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${path.basename(resolved)}`)
  }

  return resolved
}

export function validateOutputDir(rawDir: unknown, fallbackDir: string): string {
  const candidate = typeof rawDir === 'string' && rawDir.trim() ? rawDir.trim() : fallbackDir
  if (candidate.includes('\0') || candidate.startsWith('\\\\.\\') || candidate.startsWith('\\\\?\\')) {
    throw new Error('Invalid output directory path.')
  }

  const resolved = path.resolve(candidate)
  if (!path.isAbsolute(resolved)) {
    throw new Error('Output directory must be an absolute path.')
  }

  fs.mkdirSync(resolved, { recursive: true })
  const stat = fs.statSync(resolved)
  if (!stat.isDirectory()) {
    throw new Error('Output path is not a directory.')
  }
  return resolved
}

export function sanitizeBaseName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/^\.+/, '')
    .trim()
  if (!cleaned || RESERVED_WIN_NAMES.test(cleaned)) {
    return 'omnishift_output'
  }
  return cleaned
}

export function buildUniqueOutputPath(
  outputDir: string,
  inputPath: string,
  targetExt: string,
  conflictResolution: 'rename' | 'overwrite' = 'rename',
  suffix = ''
): string {
  const safeExt = targetExt.replace(/^\./, '').replace(/[^a-z0-9]/gi, '').toLowerCase()
  const rawBase = path.basename(inputPath, path.extname(inputPath))
  const safeBase = sanitizeBaseName(rawBase) + suffix
  const resolvedDir = path.resolve(outputDir)

  let candidate = path.resolve(resolvedDir, `${safeBase}.${safeExt}`)
  if (!candidate.startsWith(resolvedDir + path.sep) && candidate !== resolvedDir) {
    throw new Error('Resolved output path escaped output directory.')
  }

  if (conflictResolution === 'overwrite') {
    if (path.resolve(inputPath).toLowerCase() === candidate.toLowerCase()) {
      candidate = path.resolve(resolvedDir, `${safeBase}_converted.${safeExt}`)
    }
    return candidate
  }

  let counter = 1
  while (
    fs.existsSync(candidate) ||
    path.resolve(inputPath).toLowerCase() === candidate.toLowerCase()
  ) {
    candidate = path.resolve(resolvedDir, `${safeBase} (${counter}).${safeExt}`)
    counter += 1
  }
  return candidate
}

export function safeUnlink(filePath: string | null | undefined): void {
  if (!filePath) return
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  } catch {
    // Ignore cleanup errors for partial files
  }
}

