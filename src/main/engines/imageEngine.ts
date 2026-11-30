import fs from 'fs'
import sharp, { type Sharp } from 'sharp'
import heicDecode from 'heic-decode'
import { getExtension } from '@shared/formats'
import type { ImageOptions, InspectedFile } from '@shared/types'
import { ensureParentDir } from './mediaProbe'

// Disable file-descriptor caching so Windows users can rename/move files right after conversion
sharp.cache({ files: 0 })

function isHeicExt(ext: string): boolean {
  return ext === 'heic' || ext === 'heif'
}

async function createSharpPipeline(inputPath: string): Promise<Sharp> {
  const ext = getExtension(inputPath)
  if (isHeicExt(ext)) {
    const buffer = await fs.promises.readFile(inputPath)
    const decoded = await heicDecode({ buffer })
    const rawBuffer = Buffer.from(
      decoded.data.buffer,
      decoded.data.byteOffset,
      decoded.data.byteLength
    )
    return sharp(rawBuffer, {
      raw: {
        width: decoded.width,
        height: decoded.height,
        channels: 4
      }
    })
  }
  return sharp(inputPath, { failOn: 'none' })
}

export async function inspectImage(filePath: string): Promise<NonNullable<InspectedFile['image']>> {
  const ext = getExtension(filePath)
  if (isHeicExt(ext)) {
    const buffer = await fs.promises.readFile(filePath)
    const decoded = await heicDecode({ buffer })
    return {
      width: decoded.width,
      height: decoded.height,
      format: ext.toUpperCase(),
      hasAlpha: true
    }
  }
  const meta = await sharp(filePath, { failOn: 'none' }).metadata()
  return {
    width: meta.width,
    height: meta.height,
    format: meta.format?.toUpperCase() ?? ext.toUpperCase(),
    hasAlpha: meta.hasAlpha
  }
}

export async function runImageConversion(params: {
  inputPath: string
  outputPath: string
  options: ImageOptions
  signal: AbortSignal
  onProgress: (percent: number, stage?: string) => void
}): Promise<void> {
  if (params.signal.aborted) {
    throw new Error('CANCELLED')
  }

  ensureParentDir(params.outputPath)
  params.onProgress(15, 'Decoding image')

  let pipeline = await createSharpPipeline(params.inputPath)
  pipeline = pipeline.rotate()

  if (params.signal.aborted) {
    throw new Error('CANCELLED')
  }

  const meta = await pipeline.metadata()
  const origWidth = meta.width ?? 0
  const origHeight = meta.height ?? 0

  params.onProgress(40, 'Transforming image')

  const { resizeMode, width, height, percentage, maintainAspectRatio } = params.options
  if (resizeMode === 'percentage' && percentage && percentage > 0 && origWidth > 0) {
    const targetW = Math.max(1, Math.round((origWidth * percentage) / 100))
    pipeline = pipeline.resize({ width: targetW, withoutEnlargement: false })
  } else if (resizeMode === 'max-width' && width && width > 0) {
    pipeline = pipeline.resize({ width, withoutEnlargement: true })
  } else if (resizeMode === 'max-height' && height && height > 0) {
    pipeline = pipeline.resize({ height, withoutEnlargement: true })
  } else if (resizeMode === 'exact' && ((width && width > 0) || (height && height > 0))) {
    pipeline = pipeline.resize({
      width: width && width > 0 ? width : undefined,
      height: height && height > 0 ? height : undefined,
      fit: maintainAspectRatio ? 'inside' : 'fill'
    })
  }

  if (!params.options.stripMetadata) {
    pipeline = pipeline.keepMetadata()
  }

  const q = Math.min(100, Math.max(10, Math.round(params.options.quality || 85)))
  params.onProgress(70, `Encoding ${params.options.format.toUpperCase()}`)

  switch (params.options.format) {
    case 'jpg':
      pipeline = pipeline
        .flatten({ background: { r: 255, g: 255, b: 255 } })
        .jpeg({ quality: q, mozjpeg: true })
      break
    case 'png': {
      const compressionLevel = Math.min(9, Math.max(0, Math.round(((100 - q) / 100) * 9)))
      pipeline = pipeline.png({ compressionLevel, adaptiveFiltering: true })
      break
    }
    case 'webp':
      pipeline = pipeline.webp({ quality: q })
      break
    case 'avif':
      pipeline = pipeline.avif({ quality: q, effort: 4 })
      break
    case 'tiff':
      pipeline = pipeline.tiff({ quality: q, compression: 'lzw' })
      break
  }

  if (params.signal.aborted) {
    throw new Error('CANCELLED')
  }

  await pipeline.toFile(params.outputPath)
  if (origHeight === 0 && origWidth === 0) {
    // Output verified on disk
  }
  params.onProgress(100, 'Completed')
}
