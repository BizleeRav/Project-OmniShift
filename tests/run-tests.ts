import assert from 'assert'
import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import sharp from 'sharp'
import { OmniDatabase } from '../src/main/database'
import { runAudioConversion } from '../src/main/engines/audioEngine'
import { detectOfficeCapabilities, runDocumentConversion } from '../src/main/engines/documentEngine'
import { runImageConversion } from '../src/main/engines/imageEngine'
import { getFfmpegPath, probeMedia } from '../src/main/engines/mediaProbe'
import { getWhisperCliPath } from '../src/main/engines/transcription/localWhisperProvider'
import { WhisperModelManager } from '../src/main/engines/transcription/modelManager'
import { runVideoConversion } from '../src/main/engines/videoEngine'
import { formatSrt, formatVtt, QueueManager } from '../src/main/queueManager'
import { buildUniqueOutputPath, validateInputPath } from '../src/main/security'

async function main() {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnishift-test-'))
  console.log('Running OmniShift automated engine tests in:', workDir)
  const controller = new AbortController()

  try {
    // 1. Security & Path Validation
    const sampleTxt = path.join(workDir, 'hello.txt')
    fs.writeFileSync(sampleTxt, 'OmniShift local file processing verification.\nSecond line here.', 'utf8')
    assert.strictEqual(validateInputPath(sampleTxt), path.resolve(sampleTxt))
    assert.throws(() => validateInputPath('\\\\.\\PhysicalDrive0'))
    assert.throws(() => validateInputPath(path.join(workDir, 'missing.txt')))

    const out1 = buildUniqueOutputPath(workDir, sampleTxt, 'pdf', 'rename')
    fs.writeFileSync(out1, 'dummy')
    const out2 = buildUniqueOutputPath(workDir, sampleTxt, 'pdf', 'rename')
    assert.notStrictEqual(out1, out2)
    assert.ok(out2.endsWith('hello (1).pdf'))
    fs.unlinkSync(out1)
    console.log('PASS: Security & unique path validation')

    // 2. SQLite Database
    const db = new OmniDatabase(path.join(workDir, 'test.db'), workDir)
    const initialSettings = db.getSettings()
    assert.strictEqual(initialSettings.language, 'en')
    const updated = db.updateSettings({ language: 'id', maxConcurrentJobs: 3 })
    assert.strictEqual(updated.language, 'id')
    assert.strictEqual(updated.maxConcurrentJobs, 3)

    db.addHistory({
      id: 'job-1',
      tool: 'image',
      inputPath: sampleTxt,
      inputName: 'hello.png',
      inputSize: 2000,
      outputPath: out1,
      outputSize: 900,
      targetFormat: 'webp',
      status: 'completed',
      durationMs: 120,
      createdAt: Date.now()
    })
    const stats = db.getHistoryStats()
    assert.strictEqual(stats.totalCompleted, 1)
    assert.strictEqual(stats.totalBytesSaved, 1100)
    db.close()
    console.log('PASS: SQLite persistence & stats')

    // 3. Image Engine
    const srcPng = path.join(workDir, 'sample.png')
    await sharp({
      create: { width: 400, height: 200, channels: 4, background: { r: 40, g: 120, b: 220, alpha: 1 } }
    })
      .png()
      .toFile(srcPng)

    const outWebp = path.join(workDir, 'sample.webp')
    await runImageConversion({
      inputPath: srcPng,
      outputPath: outWebp,
      options: {
        format: 'webp',
        quality: 80,
        resizeMode: 'max-width',
        width: 200,
        maintainAspectRatio: true,
        stripMetadata: true
      },
      signal: controller.signal,
      onProgress: () => {}
    })
    const webpMeta = await sharp(outWebp).metadata()
    assert.strictEqual(webpMeta.format, 'webp')
    assert.strictEqual(webpMeta.width, 200)
    assert.strictEqual(webpMeta.height, 100)

    const outAvif = path.join(workDir, 'sample.avif')
    await runImageConversion({
      inputPath: srcPng,
      outputPath: outAvif,
      options: {
        format: 'avif',
        quality: 70,
        resizeMode: 'original',
        maintainAspectRatio: true,
        stripMetadata: true
      },
      signal: controller.signal,
      onProgress: () => {}
    })
    assert.ok(fs.statSync(outAvif).size > 0)
    console.log('PASS: Image Engine (PNG -> WEBP resized + AVIF)')

    // 4. Video & Audio Engines via real FFmpeg generated test clip
    const ffmpeg = getFfmpegPath()
    assert.ok(ffmpeg, 'FFmpeg path must resolve')
    const srcVideo = path.join(workDir, 'sample_input.mp4')
    execFileSync(
      ffmpeg,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=duration=2:size=320x240:rate=24',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=2',
        '-c:v',
        'libx264',
        '-c:a',
        'aac',
        '-shortest',
        srcVideo
      ],
      { windowsHide: true }
    )

    const probedSrc = await probeMedia(srcVideo)
    assert.ok(probedSrc.hasVideo && probedSrc.hasAudio)

    const outVideo = path.join(workDir, 'converted_video.mp4')
    await runVideoConversion({
      inputPath: srcVideo,
      outputPath: outVideo,
      options: {
        format: 'mp4',
        codec: 'h264',
        resolution: '1280x720',
        qualityPreset: 'balanced',
        audioBitrate: '128k'
      },
      signal: controller.signal,
      onProgress: () => {}
    })
    const probedOutVid = await probeMedia(outVideo)
    assert.strictEqual(probedOutVid.codec, 'h264')
    assert.strictEqual(probedOutVid.width, 320)

    // Extract audio with 1-second trim (0.5s to 1.5s)
    const outExtractedMp3 = path.join(workDir, 'extracted.mp3')
    await runAudioConversion({
      inputPath: srcVideo,
      outputPath: outExtractedMp3,
      extractFromVideo: true,
      options: {
        format: 'mp3',
        bitrate: '192k',
        sampleRate: '44100',
        channels: 'mono',
        trimEnabled: true,
        startTimeSec: 0.5,
        endTimeSec: 1.5
      },
      signal: controller.signal,
      onProgress: () => {}
    })
    const probedMp3 = await probeMedia(outExtractedMp3)
    assert.strictEqual(probedMp3.audioCodec, 'mp3')
    assert.ok((probedMp3.duration ?? 0) > 0.7 && (probedMp3.duration ?? 0) < 1.35)

    // Audio convert MP3 -> FLAC
    const outFlac = path.join(workDir, 'converted.flac')
    await runAudioConversion({
      inputPath: outExtractedMp3,
      outputPath: outFlac,
      options: {
        format: 'flac',
        bitrate: 'lossless',
        sampleRate: '48000',
        channels: 'stereo'
      },
      signal: controller.signal,
      onProgress: () => {}
    })
    const probedFlac = await probeMedia(outFlac)
    assert.strictEqual(probedFlac.audioCodec, 'flac')
    console.log('PASS: Video Converter, Audio Converter & Extract Audio (with Trim)')

    // 5. Document Engine
    const outPdf = path.join(workDir, 'from_txt.pdf')
    await runDocumentConversion({
      inputPath: sampleTxt,
      outputPath: outPdf,
      options: { targetFormat: 'pdf' },
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      signal: controller.signal,
      onProgress: () => {}
    })
    assert.ok(fs.statSync(outPdf).size > 500)

    const outDocx = path.join(workDir, 'from_pdf.docx')
    await runDocumentConversion({
      inputPath: outPdf,
      outputPath: outDocx,
      options: { targetFormat: 'docx' },
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      signal: controller.signal,
      onProgress: () => {}
    })
    assert.ok(fs.statSync(outDocx).size > 1000)

    const outHtml = path.join(workDir, 'from_docx.html')
    await runDocumentConversion({
      inputPath: outDocx,
      outputPath: outHtml,
      options: { targetFormat: 'html' },
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      signal: controller.signal,
      onProgress: () => {}
    })
    const htmlContent = fs.readFileSync(outHtml, 'utf8')
    assert.ok(htmlContent.includes('OmniShift local file processing verification'))

    const srcCsv = path.join(workDir, 'sheet.csv')
    fs.writeFileSync(srcCsv, 'Name,Role\nAlice,Engineer\nBob,Designer\n', 'utf8')
    const outXlsx = path.join(workDir, 'sheet.xlsx')
    await runDocumentConversion({
      inputPath: srcCsv,
      outputPath: outXlsx,
      options: { targetFormat: 'xlsx' },
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      signal: controller.signal,
      onProgress: () => {}
    })
    const outJson = path.join(workDir, 'sheet.json')
    await runDocumentConversion({
      inputPath: outXlsx,
      outputPath: outJson,
      options: { targetFormat: 'json' },
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      signal: controller.signal,
      onProgress: () => {}
    })
    const parsedJson = JSON.parse(fs.readFileSync(outJson, 'utf8'))
    assert.strictEqual(parsedJson.length, 2)
    assert.strictEqual(parsedJson[0].Name, 'Alice')

    const officeCaps = await detectOfficeCapabilities('')
    console.log('Office capabilities detected:', officeCaps)
    if (officeCaps.msOfficeApps.word || officeCaps.libreOfficeAvailable) {
      const officePdf = path.join(workDir, 'office_export.pdf')
      await runDocumentConversion({
        inputPath: outDocx,
        outputPath: officePdf,
        options: { targetFormat: 'pdf' },
        libreOfficePath: officeCaps.libreOfficePath,
        preferMsOfficeForPdf: true,
        signal: controller.signal,
        onProgress: () => {}
      })
      assert.ok(fs.statSync(officePdf).size > 1000)
      console.log('PASS: Office -> PDF export verified!')
    }
    console.log('PASS: Document Engine (TXT -> PDF -> DOCX -> HTML & CSV -> XLSX -> JSON)')

    // 6. Transcription formatters & On-Demand Model Manager (zero pre-downloaded models!)
    const whisperCli = getWhisperCliPath()
    assert.ok(whisperCli, 'whisper-cli.exe must be provisioned in resources/whisper')
    execFileSync(whisperCli, ['--help'], { windowsHide: true })

    const modelMgr = new WhisperModelManager(path.join(workDir, 'models'))
    const models = modelMgr.listModels()
    assert.strictEqual(models.length, 4)
    assert.ok(models.every((m) => m.downloaded === false))

    const srt = formatSrt([
      { id: 1, startMs: 0, endMs: 2500, text: 'Halo dunia' },
      { id: 2, startMs: 2500, endMs: 5100, text: 'Welcome to OmniShift' }
    ])
    assert.ok(srt.includes('00:00:00,000 --> 00:00:02,500'))
    const vtt = formatVtt([{ id: 1, startMs: 1200, endMs: 3400, text: 'Test line' }])
    assert.ok(vtt.startsWith('WEBVTT') && vtt.includes('00:00:01.200 --> 00:00:03.400'))
    console.log('PASS: Transcription ModelManager & SRT/VTT formatters')

    // 7. End-to-End QueueManager -> ImageEngine -> SQLite History
    const queueDb = new OmniDatabase(path.join(workDir, 'queue.db'), workDir)
    const queue = new QueueManager({
      db: queueDb,
      modelManager: modelMgr,
      defaultOutputDir: workDir,
      getDecryptedCloudKey: () => null
    })
    const enqueued = queue.enqueue({
      tool: 'image',
      inputPaths: [srcPng],
      outputDir: workDir,
      options: {
        format: 'jpg',
        quality: 85,
        resizeMode: 'percentage',
        percentage: 50,
        maintainAspectRatio: true,
        stripMetadata: true
      }
    })
    assert.strictEqual(enqueued.length, 1)
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Queue timeout')), 15000)
      const unsub = queue.subscribe((jobs) => {
        const j = jobs.find((x) => x.id === enqueued[0].id)
        if (j?.status === 'completed') {
          clearTimeout(timeout)
          unsub()
          resolve()
        } else if (j?.status === 'failed') {
          clearTimeout(timeout)
          unsub()
          reject(new Error(j.error || 'Queue job failed'))
        }
      })
    })
    const qHistory = queueDb.listHistory()
    assert.strictEqual(qHistory.length, 1)
    assert.strictEqual(qHistory[0].status, 'completed')
    assert.ok(fs.existsSync(qHistory[0].outputPath))
    queueDb.close()
    console.log('PASS: QueueManager end-to-end execution & history logging')

    console.log('\nALL OMNISHIFT ENGINE TESTS PASSED!')
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 })
    } catch {
      // Windows COM/AV may release handle slightly asynchronously
    }
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err)
  process.exit(1)
})

