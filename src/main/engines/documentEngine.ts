import fs from 'fs'
import os from 'os'
import path from 'path'
import { execFile, spawn } from 'child_process'
import { promisify } from 'util'
import { Document, Packer, PageBreak, Paragraph, TextRun } from 'docx'
import mammoth from 'mammoth'
import heicDecode from 'heic-decode'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import sharp from 'sharp'
import * as XLSX from 'xlsx'

function ensurePdfGlobals(): void {
  const g = globalThis as Record<string, unknown>
  if (!g.DOMMatrix) {
    g.DOMMatrix = class DOMMatrixPolyfill {
      a = 1
      b = 0
      c = 0
      d = 1
      e = 0
      f = 0
      constructor(init?: number[] | string) {
        if (Array.isArray(init) && init.length >= 6) {
          ;[this.a, this.b, this.c, this.d, this.e, this.f] = init
        }
      }
      translate(): this {
        return this
      }
      scale(): this {
        return this
      }
      multiplySelf(): this {
        return this
      }
      preMultiplySelf(): this {
        return this
      }
      invertSelf(): this {
        return this
      }
    }
  }
  if (!g.ImageData) {
    g.ImageData = class ImageDataPolyfill {
      width = 0
      height = 0
      data = new Uint8ClampedArray(0)
    }
  }
  if (!g.Path2D) {
    g.Path2D = class Path2DPolyfill {
      addPath(): void {}
      rect(): void {}
    }
  }
}
import { IMAGE_EXTENSIONS, getExtension } from '@shared/formats'
import type { DocumentOptions } from '@shared/types'
import { ensureParentDir } from './mediaProbe'

const execFileAsync = promisify(execFile)

export interface OfficeCapabilities {
  msOfficeAvailable: boolean
  msOfficeApps: {
    word: boolean
    excel: boolean
    powerpoint: boolean
  }
  libreOfficeAvailable: boolean
  libreOfficePath: string
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p, fs.constants.F_OK)
    return true
  } catch {
    return false
  }
}

async function queryRegistryAppPath(exeName: string): Promise<boolean> {
  if (process.platform !== 'win32') return false
  const keys = [
    `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exeName}`,
    `HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exeName}`
  ]
  for (const key of keys) {
    try {
      const { stdout } = await execFileAsync('reg.exe', ['query', key, '/ve'], {
        windowsHide: true,
        timeout: 3000
      })
      const match = stdout.match(/REG_SZ\s+(.+)/i)
      if (match?.[1]) {
        const cleaned = match[1].trim().replace(/^"|"$/g, '')
        if (await fileExists(cleaned)) return true
      }
    } catch {
      // Key not present
    }
  }
  return false
}

export async function detectOfficeCapabilities(
  customLibreOfficePath = ''
): Promise<OfficeCapabilities> {
  const [word, excel, powerpoint] = await Promise.all([
    queryRegistryAppPath('WINWORD.EXE'),
    queryRegistryAppPath('EXCEL.EXE'),
    queryRegistryAppPath('POWERPNT.EXE')
  ])

  let libreOfficePath = ''
  const candidates = [
    customLibreOfficePath,
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe'
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      libreOfficePath = candidate
      break
    }
  }

  if (!libreOfficePath && process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync('where.exe', ['soffice'], {
        windowsHide: true,
        timeout: 3000
      })
      const first = stdout.split(/\r?\n/).find((l) => l.trim().endsWith('.exe'))
      if (first && (await fileExists(first.trim()))) {
        libreOfficePath = first.trim()
      }
    } catch {
      // Not on PATH
    }
  }

  return {
    msOfficeAvailable: word || excel || powerpoint,
    msOfficeApps: { word, excel, powerpoint },
    libreOfficeAvailable: Boolean(libreOfficePath),
    libreOfficePath
  }
}

async function convertViaMsOfficeCom(
  appKind: 'word' | 'excel' | 'powerpoint',
  inputPath: string,
  outputPath: string,
  signal: AbortSignal,
  wordTargetFormat: 'pdf' | 'docx' | 'html' | 'txt' = 'pdf'
): Promise<void> {
  let script = ''
  if (appKind === 'word') {
    const saveStep =
      wordTargetFormat === 'docx'
        ? `$doc.SaveAs2($outPath, 16)`
        : wordTargetFormat === 'html'
          ? `$doc.SaveAs2($outPath, 10)`
          : wordTargetFormat === 'txt'
            ? `$doc.SaveAs2($outPath, 7)`
            : `$doc.ExportAsFixedFormat($outPath, 17, $false, 0, 0, 0, 0, 0, $true, $true, 1, $true, $true, $false)`
    script = `
$ErrorActionPreference = 'Stop'
$inPath = $env:OMNISHIFT_IN
$outPath = $env:OMNISHIFT_OUT
$word = $null
$doc = $null
try {
  $optPath = 'HKCU:\\Software\\Microsoft\\Office\\16.0\\Word\\Options'
  if (Test-Path $optPath) {
    Set-ItemProperty -Path $optPath -Name 'DisableConvertPdfWarning' -Value 1 -Type DWord -ErrorAction SilentlyContinue
  }
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $word.Options.ConfirmConversions = $false
  $doc = $word.Documents.Open($inPath, $false, $true, $false)
  ${saveStep}
} finally {
  if ($doc -ne $null) { $doc.Close($false) | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null }
  if ($word -ne $null) { $word.Quit() | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}`
  } else if (appKind === 'excel') {
    script = `
$ErrorActionPreference = 'Stop'
$inPath = $env:OMNISHIFT_IN
$outPath = $env:OMNISHIFT_OUT
$excel = $null
$wb = $null
try {
  $excel = New-Object -ComObject Excel.Application
  $excel.Visible = $false
  $excel.DisplayAlerts = $false
  $wb = $excel.Workbooks.Open($inPath, 0, $true)
  $wb.ExportAsFixedFormat(0, $outPath, 0, $true, $false)
} finally {
  if ($wb -ne $null) { $wb.Close($false) | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) | Out-Null }
  if ($excel -ne $null) { $excel.Quit() | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}`
  } else {
    script = `
$ErrorActionPreference = 'Stop'
$inPath = $env:OMNISHIFT_IN
$outPath = $env:OMNISHIFT_OUT
$ppt = $null
$pres = $null
try {
  $ppt = New-Object -ComObject PowerPoint.Application
  $pres = $ppt.Presentations.Open($inPath, $true, $false, $false)
  $pres.ExportAsFixedFormat($outPath, 2, 2)
} finally {
  if ($pres -ne $null) { $pres.Close() | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($pres) | Out-Null }
  if ($ppt -ne $null) { $ppt.Quit() | Out-Null; [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt) | Out-Null }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}`
  }

  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        windowsHide: true,
        shell: false,
        env: {
          ...process.env,
          OMNISHIFT_IN: path.resolve(inputPath),
          OMNISHIFT_OUT: path.resolve(outputPath)
        }
      }
    )

    let stderr = ''
    let aborted = false
    let timedOut = false
    const timeoutId = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, 120_000)

    const onAbort = (): void => {
      aborted = true
      child.kill('SIGTERM')
    }
    signal.addEventListener('abort', onAbort, { once: true })

    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString('utf8')
    })

    child.on('error', (err) => {
      clearTimeout(timeoutId)
      signal.removeEventListener('abort', onAbort)
      reject(err)
    })

    child.on('close', (code) => {
      clearTimeout(timeoutId)
      signal.removeEventListener('abort', onAbort)
      if (aborted) {
        reject(new Error('CANCELLED'))
        return
      }
      if (timedOut) {
        reject(new Error('Microsoft Office conversion timed out after 120 seconds.'))
        return
      }
      if (code === 0 && fs.existsSync(outputPath)) {
        resolve()
      } else {
        reject(new Error(stderr.trim() || `Microsoft Office export failed (exit ${code}).`))
      }
    })
  })
}

async function convertViaLibreOffice(
  sofficePath: string,
  inputPath: string,
  outputPath: string,
  targetExt: string,
  signal: AbortSignal,
  inFilter?: string
): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnishift-lo-'))
  const profileUri = `file:///${path.join(tempDir, 'profile').replace(/\\/g, '/')}`

  const args = [
    '--headless',
    '--norestore',
    '--nolockcheck',
    `-env:UserInstallation=${profileUri}`
  ]
  if (inFilter) {
    args.push(`--infilter=${inFilter}`)
  }
  args.push('--convert-to', targetExt, '--outdir', tempDir, inputPath)

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(sofficePath, args, { windowsHide: true, shell: false })

      let stderr = ''
      let aborted = false
      const onAbort = (): void => {
        aborted = true
        child.kill('SIGTERM')
      }
      signal.addEventListener('abort', onAbort, { once: true })

      child.stderr.on('data', (d: Buffer) => {
        stderr += d.toString('utf8')
      })

      child.on('error', (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      })

      child.on('close', (code) => {
        signal.removeEventListener('abort', onAbort)
        if (aborted) {
          reject(new Error('CANCELLED'))
          return
        }
        const expectedName = `${path.basename(inputPath, path.extname(inputPath))}.${targetExt}`
        const generated = path.join(tempDir, expectedName)
        if (code === 0 && fs.existsSync(generated)) {
          fs.copyFileSync(generated, outputPath)
          resolve()
        } else {
          reject(new Error(stderr.trim() || `LibreOffice conversion failed (exit ${code}).`))
        }
      })
    })
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function wrapHtmlShell(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #1f2937; line-height: 1.65; }
  table { border-collapse: collapse; width: 100%; margin: 20px 0; font-size: 14px; }
  th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
  pre { background: #f8fafc; padding: 14px; border-radius: 6px; overflow-x: auto; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`
}

async function createPdfFromText(text: string, outputPath: string): Promise<void> {
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontSize = 11
  const lineHeight = 16
  const margin = 54
  const pageWidth = 595.28
  const pageHeight = 841.89
  const maxLineWidth = pageWidth - margin * 2

  const sanitizePdfText = (str: string): string =>
    str.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')

  const lines: string[] = []
  for (const rawParagraph of text.replace(/\r\n/g, '\n').split('\n')) {
    const clean = sanitizePdfText(rawParagraph)
    if (!clean.trim()) {
      lines.push('')
      continue
    }
    const words = clean.split(/\s+/)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxLineWidth) {
        current = candidate
      } else {
        if (current) lines.push(current)
        current = word
      }
    }
    if (current) lines.push(current)
  }

  let page = pdfDoc.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  for (const line of lines) {
    if (y < margin + lineHeight) {
      page = pdfDoc.addPage([pageWidth, pageHeight])
      y = pageHeight - margin
    }
    if (line.length > 0) {
      page.drawText(line, {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0.12, 0.14, 0.18)
      })
    }
    y -= lineHeight
  }

  const bytes = await pdfDoc.save()
  fs.writeFileSync(outputPath, bytes)
}

async function createDocxFromPages(pages: string[], outputPath: string): Promise<void> {
  const children: Paragraph[] = []
  pages.forEach((pageText, pageIdx) => {
    const normalized = pageText.replace(/\r\n/g, '\n').trim()
    const blocks = normalized ? normalized.split(/\n{2,}/) : ['']
    for (const block of blocks) {
      const trimmedLines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      if (trimmedLines.length === 0) continue

      const mergedParagraphs: string[] = []
      for (const line of trimmedLines) {
        const isBullet = /^([-*•–—]|\d+[.)])\s+/.test(line)
        const prev = mergedParagraphs[mergedParagraphs.length - 1]
        if (prev && !isBullet && !/[.!?:;]$/.test(prev) && prev.length > 35) {
          mergedParagraphs[mergedParagraphs.length - 1] = `${prev} ${line}`
        } else {
          mergedParagraphs.push(line)
        }
      }

      for (const text of mergedParagraphs) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text, font: 'Calibri', size: 22 })],
            spacing: { after: 140, line: 276 }
          })
        )
      }
    }
    if (pageIdx < pages.length - 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }))
    }
  })

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
          }
        },
        children
      }
    ]
  })
  const buffer = await Packer.toBuffer(doc)
  fs.writeFileSync(outputPath, buffer)
}

async function createPdfFromImage(inputPath: string, outputPath: string): Promise<void> {
  const ext = getExtension(inputPath)
  let pngBuffer: Buffer
  if (ext === 'heic' || ext === 'heif') {
    const buffer = await fs.promises.readFile(inputPath)
    const decoded = await heicDecode({ buffer })
    const rawBuffer = Buffer.from(
      decoded.data.buffer,
      decoded.data.byteOffset,
      decoded.data.byteLength
    )
    pngBuffer = await sharp(rawBuffer, {
      raw: {
        width: decoded.width,
        height: decoded.height,
        channels: 4
      }
    })
      .rotate()
      .png()
      .toBuffer()
  } else {
    pngBuffer = await sharp(inputPath).rotate().png().toBuffer()
  }
  const pdfDoc = await PDFDocument.create()
  const embedded = await pdfDoc.embedPng(pngBuffer)
  const page = pdfDoc.addPage([embedded.width, embedded.height])
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: embedded.width,
    height: embedded.height
  })
  const bytes = await pdfDoc.save()
  fs.writeFileSync(outputPath, bytes)
}

export async function runDocumentConversion(params: {
  inputPath: string
  outputPath: string
  options: DocumentOptions
  libreOfficePath: string
  preferMsOfficeForPdf: boolean
  signal: AbortSignal
  onProgress: (percent: number, stage?: string) => void
}): Promise<void> {
  ensureParentDir(params.outputPath)
  const sourceExt = getExtension(params.inputPath)
  const target = params.options.targetFormat

  params.onProgress(10, 'Preparing document')

  // 1. Image -> PDF
  if (IMAGE_EXTENSIONS.includes(sourceExt) && target === 'pdf') {
    params.onProgress(45, 'Embedding image into PDF')
    await createPdfFromImage(params.inputPath, params.outputPath)
    params.onProgress(100, 'Completed')
    return
  }

  // 2. Office Documents -> PDF (MS Office COM or LibreOffice Headless)
  const wordExts = ['doc', 'docx', 'rtf', 'odt']
  const excelExts = ['xls', 'xlsx', 'ods']
  const pptExts = ['ppt', 'pptx', 'odp']

  if (
    target === 'pdf' &&
    (wordExts.includes(sourceExt) || excelExts.includes(sourceExt) || pptExts.includes(sourceExt))
  ) {
    const caps = await detectOfficeCapabilities(params.libreOfficePath)
    let msApp: 'word' | 'excel' | 'powerpoint' | null = null
    if (wordExts.includes(sourceExt) && caps.msOfficeApps.word) msApp = 'word'
    if (excelExts.includes(sourceExt) && caps.msOfficeApps.excel) msApp = 'excel'
    if (pptExts.includes(sourceExt) && caps.msOfficeApps.powerpoint) msApp = 'powerpoint'

    if (params.preferMsOfficeForPdf && msApp) {
      params.onProgress(35, 'Exporting PDF via Microsoft Office')
      try {
        await convertViaMsOfficeCom(msApp, params.inputPath, params.outputPath, params.signal)
        params.onProgress(100, 'Completed')
        return
      } catch (err) {
        if ((err as Error).message === 'CANCELLED') throw err
        if (!caps.libreOfficeAvailable) throw err
      }
    }

    if (caps.libreOfficeAvailable) {
      params.onProgress(35, 'Exporting PDF via LibreOffice Headless')
      await convertViaLibreOffice(
        caps.libreOfficePath,
        params.inputPath,
        params.outputPath,
        'pdf',
        params.signal
      )
      params.onProgress(100, 'Completed')
      return
    }

    if (msApp) {
      params.onProgress(35, 'Exporting PDF via Microsoft Office')
      await convertViaMsOfficeCom(msApp, params.inputPath, params.outputPath, params.signal)
      params.onProgress(100, 'Completed')
      return
    }

    throw new Error(
      'Office-to-PDF conversion requires Microsoft Office or free LibreOffice installed on this PC.'
    )
  }

  // 3. PDF -> DOCX / TXT / HTML
  if (sourceExt === 'pdf') {
    if (target === 'docx') {
      const caps = await detectOfficeCapabilities(params.libreOfficePath)

      if (params.preferMsOfficeForPdf && caps.msOfficeApps.word) {
        params.onProgress(35, 'Converting PDF to Word (High-Fidelity Reflow)')
        try {
          await convertViaMsOfficeCom('word', params.inputPath, params.outputPath, params.signal, 'docx')
          params.onProgress(100, 'Completed')
          return
        } catch (err) {
          if ((err as Error).message === 'CANCELLED') throw err
        }
      }

      if (caps.libreOfficeAvailable) {
        params.onProgress(35, 'Converting PDF to Word via LibreOffice')
        try {
          await convertViaLibreOffice(
            caps.libreOfficePath,
            params.inputPath,
            params.outputPath,
            'docx',
            params.signal,
            'writer_pdf_import'
          )
          params.onProgress(100, 'Completed')
          return
        } catch (err) {
          if ((err as Error).message === 'CANCELLED') throw err
        }
      }

      if (!params.preferMsOfficeForPdf && caps.msOfficeApps.word) {
        params.onProgress(35, 'Converting PDF to Word (High-Fidelity Reflow)')
        try {
          await convertViaMsOfficeCom('word', params.inputPath, params.outputPath, params.signal, 'docx')
          params.onProgress(100, 'Completed')
          return
        } catch (err) {
          if ((err as Error).message === 'CANCELLED') throw err
        }
      }
    }

    params.onProgress(35, 'Extracting PDF content')
    ensurePdfGlobals()
    const { PDFParse } = await import('pdf-parse')
    const data = fs.readFileSync(params.inputPath)
    const parser = new PDFParse({ data })
    try {
      const textResult = await parser.getText()
      const pages = textResult.pages?.map((p) => p.text).filter(Boolean) ?? []
      const combined = textResult.text?.trim() || pages.join('\n\n').trim()

      if (!combined) {
        throw new Error(
          'No selectable text found in this PDF. Scanned image-only PDFs require OCR.'
        )
      }

      params.onProgress(75, `Writing ${target.toUpperCase()}`)
      if (target === 'txt') {
        fs.writeFileSync(params.outputPath, combined, 'utf8')
      } else if (target === 'html') {
        const htmlParas = combined
          .split(/\n{2,}/)
          .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
          .join('\n')
        fs.writeFileSync(
          params.outputPath,
          wrapHtmlShell(path.basename(params.inputPath), htmlParas),
          'utf8'
        )
      } else if (target === 'docx') {
        await createDocxFromPages(pages.length > 0 ? pages : [combined], params.outputPath)
      } else {
        throw new Error(`PDF cannot be directly converted to ${target.toUpperCase()}.`)
      }
      params.onProgress(100, 'Completed')
      return
    } finally {
      await parser.destroy().catch(() => {})
    }
  }

  // 3b. Legacy Word / RTF / ODT -> DOCX / HTML / TXT (via Word or LibreOffice)
  if (
    (sourceExt === 'doc' || sourceExt === 'rtf' || sourceExt === 'odt') &&
    (target === 'docx' || target === 'html' || target === 'txt')
  ) {
    const caps = await detectOfficeCapabilities(params.libreOfficePath)
    if (params.preferMsOfficeForPdf && caps.msOfficeApps.word) {
      params.onProgress(45, `Converting ${sourceExt.toUpperCase()} via Microsoft Word`)
      await convertViaMsOfficeCom('word', params.inputPath, params.outputPath, params.signal, target)
      params.onProgress(100, 'Completed')
      return
    }
    if (caps.libreOfficeAvailable) {
      params.onProgress(45, `Converting ${sourceExt.toUpperCase()} via LibreOffice`)
      await convertViaLibreOffice(
        caps.libreOfficePath,
        params.inputPath,
        params.outputPath,
        target,
        params.signal
      )
      params.onProgress(100, 'Completed')
      return
    }
    if (caps.msOfficeApps.word) {
      params.onProgress(45, `Converting ${sourceExt.toUpperCase()} via Microsoft Word`)
      await convertViaMsOfficeCom('word', params.inputPath, params.outputPath, params.signal, target)
      params.onProgress(100, 'Completed')
      return
    }
    throw new Error(
      `Converting .${sourceExt.toUpperCase()} to .${target.toUpperCase()} requires Microsoft Word or LibreOffice installed on this PC.`
    )
  }

  // 4. DOCX -> HTML / TXT
  if (sourceExt === 'docx') {
    params.onProgress(45, 'Reading Word document')
    if (target === 'html') {
      const res = await mammoth.convertToHtml({ path: params.inputPath })
      fs.writeFileSync(
        params.outputPath,
        wrapHtmlShell(path.basename(params.inputPath), res.value),
        'utf8'
      )
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'txt') {
      const res = await mammoth.extractRawText({ path: params.inputPath })
      fs.writeFileSync(params.outputPath, res.value, 'utf8')
      params.onProgress(100, 'Completed')
      return
    }
  }

  // 5. Spreadsheets (XLSX / XLS / CSV)
  if (sourceExt === 'xlsx' || sourceExt === 'xls' || sourceExt === 'csv') {
    params.onProgress(45, 'Processing spreadsheet')
    const workbook = XLSX.readFile(params.inputPath)
    if (target === 'csv') {
      const firstSheet = workbook.SheetNames[0]
      if (!firstSheet) throw new Error('Spreadsheet contains no sheets.')
      const csv = XLSX.utils.sheet_to_csv(workbook.Sheets[firstSheet])
      fs.writeFileSync(params.outputPath, csv, 'utf8')
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'json') {
      const result: Record<string, unknown[]> = {}
      for (const name of workbook.SheetNames) {
        result[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name])
      }
      const payload =
        workbook.SheetNames.length === 1 ? result[workbook.SheetNames[0]] : result
      fs.writeFileSync(params.outputPath, JSON.stringify(payload, null, 2), 'utf8')
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'html') {
      const tables = workbook.SheetNames.map(
        (name) =>
          `<h2>${escapeHtml(name)}</h2>${XLSX.utils.sheet_to_html(workbook.Sheets[name])}`
      ).join('\n')
      fs.writeFileSync(
        params.outputPath,
        wrapHtmlShell(path.basename(params.inputPath), tables),
        'utf8'
      )
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'xlsx') {
      XLSX.writeFile(workbook, params.outputPath)
      params.onProgress(100, 'Completed')
      return
    }
  }

  // 6. Plain Text / Markdown / HTML
  if (sourceExt === 'txt' || sourceExt === 'md' || sourceExt === 'html' || sourceExt === 'htm') {
    if ((sourceExt === 'html' || sourceExt === 'htm') && (target === 'pdf' || target === 'docx')) {
      const caps = await detectOfficeCapabilities(params.libreOfficePath)
      if (caps.msOfficeApps.word) {
        params.onProgress(40, `Converting HTML to ${target.toUpperCase()} via Microsoft Word`)
        try {
          await convertViaMsOfficeCom(
            'word',
            params.inputPath,
            params.outputPath,
            params.signal,
            target
          )
          params.onProgress(100, 'Completed')
          return
        } catch (err) {
          if ((err as Error).message === 'CANCELLED') throw err
        }
      }
      if (caps.libreOfficeAvailable) {
        params.onProgress(40, `Converting HTML to ${target.toUpperCase()} via LibreOffice`)
        try {
          await convertViaLibreOffice(
            caps.libreOfficePath,
            params.inputPath,
            params.outputPath,
            target,
            params.signal
          )
          params.onProgress(100, 'Completed')
          return
        } catch (err) {
          if ((err as Error).message === 'CANCELLED') throw err
        }
      }
    }

    const raw = fs.readFileSync(params.inputPath, 'utf8')
    const plain =
      sourceExt === 'html' || sourceExt === 'htm'
        ? raw
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<[^>]+>/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
        : raw

    params.onProgress(55, `Writing ${target.toUpperCase()}`)
    if (target === 'txt') {
      fs.writeFileSync(params.outputPath, plain, 'utf8')
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'html') {
      const body = `<pre>${escapeHtml(plain)}</pre>`
      fs.writeFileSync(
        params.outputPath,
        wrapHtmlShell(path.basename(params.inputPath), body),
        'utf8'
      )
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'docx') {
      await createDocxFromPages([plain], params.outputPath)
      params.onProgress(100, 'Completed')
      return
    }
    if (target === 'pdf') {
      await createPdfFromText(plain, params.outputPath)
      params.onProgress(100, 'Completed')
      return
    }
  }

  throw new Error(
    `Unsupported document conversion path: .${sourceExt.toUpperCase()} → .${target.toUpperCase()}`
  )
}

