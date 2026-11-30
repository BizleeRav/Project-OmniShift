import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import type {
  AudioOptions,
  ConversionJob,
  DocumentOptions,
  EnqueueJobRequest,
  ExtractAudioOptions,
  ImageOptions,
  TranscribeOptions,
  TranscriptionResult,
  VideoOptions
} from '@shared/types'
import { formatTimestampMs } from '@shared/formats'
import { OmniDatabase } from './database'
import { runAudioConversion } from './engines/audioEngine'
import { runDocumentConversion } from './engines/documentEngine'
import { runImageConversion } from './engines/imageEngine'
import { runVideoConversion } from './engines/videoEngine'
import { LocalWhisperProvider } from './engines/transcription/localWhisperProvider'
import { CloudTranscriptionProvider } from './engines/transcription/cloudPlaceholderProvider'
import { WhisperModelManager } from './engines/transcription/modelManager'
import {
  buildUniqueOutputPath,
  safeUnlink,
  validateInputPath,
  validateOutputDir
} from './security'

export function formatSrt(segments: TranscriptionResult['segments']): string {
  return segments
    .map(
      (seg, idx) =>
        `${idx + 1}\n${formatTimestampMs(seg.startMs, ',')} --> ${formatTimestampMs(seg.endMs, ',')}\n${seg.text.trim()}\n`
    )
    .join('\n')
}

export function formatVtt(segments: TranscriptionResult['segments']): string {
  const body = segments
    .map(
      (seg) =>
        `${formatTimestampMs(seg.startMs, '.')} --> ${formatTimestampMs(seg.endMs, '.')}\n${seg.text.trim()}\n`
    )
    .join('\n')
  return `WEBVTT\n\n${body}`
}

export class QueueManager {
  private jobs = new Map<string, ConversionJob>()
  private controllers = new Map<string, AbortController>()
  private runningIds = new Set<string>()
  private listeners = new Set<(jobs: ConversionJob[]) => void>()
  private db: OmniDatabase
  private modelManager: WhisperModelManager
  private localWhisper: LocalWhisperProvider
  private defaultOutputDir: string
  private lastEmitTime = 0
  private pendingEmitTimer: NodeJS.Timeout | null = null
  private getDecryptedCloudKey: () => string | null
  private disposed = false

  constructor(params: {
    db: OmniDatabase
    modelManager: WhisperModelManager
    defaultOutputDir: string
    getDecryptedCloudKey: () => string | null
  }) {
    this.db = params.db
    this.modelManager = params.modelManager
    this.localWhisper = new LocalWhisperProvider(this.modelManager)
    this.defaultOutputDir = params.defaultOutputDir
    this.getDecryptedCloudKey = params.getDecryptedCloudKey
  }

  subscribe(listener: (jobs: ConversionJob[]) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  listJobs(): ConversionJob[] {
    return Array.from(this.jobs.values())
  }

  private emitNow(): void {
    if (this.pendingEmitTimer) {
      clearTimeout(this.pendingEmitTimer)
      this.pendingEmitTimer = null
    }
    this.lastEmitTime = Date.now()
    const snapshot = this.listJobs()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  private emitThrottled(): void {
    const elapsed = Date.now() - this.lastEmitTime
    if (elapsed >= 120) {
      this.emitNow()
      return
    }
    if (!this.pendingEmitTimer) {
      this.pendingEmitTimer = setTimeout(() => {
        this.emitNow()
      }, 120 - elapsed)
    }
  }

  private getTargetFormat(request: EnqueueJobRequest): string {
    switch (request.tool) {
      case 'video':
        return (request.options as VideoOptions).format
      case 'image':
        return (request.options as ImageOptions).format
      case 'document':
        return (request.options as DocumentOptions).targetFormat
      case 'audio':
      case 'extract-audio':
        return (request.options as AudioOptions).format
      case 'transcribe': {
        const opts = request.options as TranscribeOptions
        return opts.exportFormats[0] ?? 'txt'
      }
    }
  }

  enqueue(request: EnqueueJobRequest): ConversionJob[] {
    const settings = this.db.getSettings()
    const targetFormat = this.getTargetFormat(request)
    const created: ConversionJob[] = []

    for (const rawInput of request.inputPaths) {
      const inputPath = validateInputPath(rawInput)
      const stat = fs.statSync(inputPath)
      const fallbackDir =
        settings.outputMode === 'custom' && settings.customOutputDir
          ? settings.customOutputDir
          : path.dirname(inputPath)
      const outputDir = validateOutputDir(request.outputDir, fallbackDir || this.defaultOutputDir)

      const job: ConversionJob = {
        id: crypto.randomUUID(),
        tool: request.tool,
        inputPath,
        inputName: path.basename(inputPath),
        inputSize: stat.size,
        outputDir,
        outputPath: null,
        outputSize: null,
        targetFormat,
        options: request.options,
        status: 'queued',
        progress: 0,
        createdAt: Date.now()
      }

      this.jobs.set(job.id, job)
      created.push(job)
    }

    this.emitNow()
    void this.pumpQueue()
    return created
  }

  cancel(jobId: string): void {
    const job = this.jobs.get(jobId)
    if (!job) return

    if (job.status === 'queued') {
      job.status = 'cancelled'
      job.completedAt = Date.now()
      job.stageMessage = 'Cancelled'
      this.recordHistory(job, 'cancelled')
      this.emitNow()
      return
    }

    if (job.status === 'processing') {
      const controller = this.controllers.get(jobId)
      controller?.abort()
    }
  }

  retry(jobId: string): void {
    const job = this.jobs.get(jobId)
    if (!job || (job.status !== 'failed' && job.status !== 'cancelled')) return

    job.status = 'queued'
    job.progress = 0
    job.error = undefined
    job.stageMessage = undefined
    job.outputPath = null
    job.outputSize = null
    job.startedAt = undefined
    job.completedAt = undefined

    this.emitNow()
    void this.pumpQueue()
  }

  remove(jobId: string): void {
    const job = this.jobs.get(jobId)
    if (!job || job.status === 'processing') return
    this.jobs.delete(jobId)
    this.emitNow()
  }

  clearFinished(): void {
    for (const [id, job] of this.jobs.entries()) {
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        this.jobs.delete(id)
      }
    }
    this.emitNow()
  }

  dispose(): void {
    this.disposed = true
    if (this.pendingEmitTimer) {
      clearTimeout(this.pendingEmitTimer)
      this.pendingEmitTimer = null
    }
    for (const controller of this.controllers.values()) {
      controller.abort()
    }
  }

  private async pumpQueue(): Promise<void> {
    if (this.disposed || !this.db.isOpen()) return
    const hasQueued = Array.from(this.jobs.values()).some((j) => j.status === 'queued')
    if (!hasQueued) return

    const settings = this.db.getSettings()
    const maxConcurrent = Math.min(Math.max(settings.maxConcurrentJobs || 2, 1), 4)

    while (this.runningIds.size < maxConcurrent && !this.disposed && this.db.isOpen()) {
      const nextJob = Array.from(this.jobs.values()).find((j) => j.status === 'queued')
      if (!nextJob) break
      this.runningIds.add(nextJob.id)
      void this.executeJob(nextJob).finally(() => {
        this.runningIds.delete(nextJob.id)
        void this.pumpQueue()
      })
    }
  }

  private async executeJob(job: ConversionJob): Promise<void> {
    const settings = this.db.getSettings()
    const controller = new AbortController()
    this.controllers.set(job.id, controller)

    job.status = 'processing'
    job.startedAt = Date.now()
    job.progress = 1
    this.emitNow()

    let plannedOutputPath: string | null = null
    let transcriptionId: string | undefined

    try {
      const updateProgress = (pct: number, stage?: string): void => {
        if (job.status !== 'processing') return
        job.progress = Math.min(100, Math.max(0, Math.round(pct)))
        if (stage) job.stageMessage = stage
        this.emitThrottled()
      }

      if (job.tool === 'transcribe') {
        const opts = job.options as TranscribeOptions
        const provider =
          opts.provider === 'cloud-future'
            ? new CloudTranscriptionProvider(settings.cloudProvider, this.getDecryptedCloudKey())
            : this.localWhisper

        const outputBasePath = buildUniqueOutputPath(
          job.outputDir,
          job.inputPath,
          opts.exportFormats[0] ?? 'txt',
          settings.conflictResolution
        )
        plannedOutputPath = outputBasePath

        const result = await provider.transcribe({
          inputPath: job.inputPath,
          language: opts.language,
          modelId: opts.modelId,
          signal: controller.signal,
          onProgress: updateProgress
        })

        const exportedPaths: string[] = []
        if (opts.autoExport) {
          const formats = opts.exportFormats.length > 0 ? opts.exportFormats : (['txt'] as const)
          for (const fmt of formats) {
            const targetPath = buildUniqueOutputPath(
              job.outputDir,
              job.inputPath,
              fmt,
              settings.conflictResolution
            )
            const content =
              fmt === 'srt'
                ? formatSrt(result.segments)
                : fmt === 'vtt'
                  ? formatVtt(result.segments)
                  : result.fullText
            fs.writeFileSync(targetPath, content, 'utf8')
            exportedPaths.push(targetPath)
          }
        }

        const primaryOut = exportedPaths[0] ?? ''
        const outStat = primaryOut && fs.existsSync(primaryOut) ? fs.statSync(primaryOut).size : 0
        transcriptionId = crypto.randomUUID()

        this.db.saveTranscription({
          id: transcriptionId,
          jobId: job.id,
          inputPath: job.inputPath,
          inputName: job.inputName,
          language: result.detectedLanguage,
          modelId: opts.modelId,
          segments: result.segments,
          fullText: result.fullText,
          exportedPaths,
          createdAt: Date.now(),
          updatedAt: Date.now()
        })

        job.outputPath = primaryOut || null
        job.outputSize = outStat
      } else {
        plannedOutputPath = buildUniqueOutputPath(
          job.outputDir,
          job.inputPath,
          job.targetFormat,
          settings.conflictResolution
        )

        if (job.tool === 'video') {
          await runVideoConversion({
            inputPath: job.inputPath,
            outputPath: plannedOutputPath,
            options: job.options as VideoOptions,
            signal: controller.signal,
            onProgress: updateProgress
          })
        } else if (job.tool === 'image') {
          await runImageConversion({
            inputPath: job.inputPath,
            outputPath: plannedOutputPath,
            options: job.options as ImageOptions,
            signal: controller.signal,
            onProgress: updateProgress
          })
        } else if (job.tool === 'document') {
          await runDocumentConversion({
            inputPath: job.inputPath,
            outputPath: plannedOutputPath,
            options: job.options as DocumentOptions,
            libreOfficePath: settings.libreOfficePath,
            preferMsOfficeForPdf: settings.preferMsOfficeForPdf,
            signal: controller.signal,
            onProgress: updateProgress
          })
        } else if (job.tool === 'audio' || job.tool === 'extract-audio') {
          await runAudioConversion({
            inputPath: job.inputPath,
            outputPath: plannedOutputPath,
            options: job.options as ExtractAudioOptions,
            extractFromVideo: job.tool === 'extract-audio',
            signal: controller.signal,
            onProgress: updateProgress
          })
        }

        const stat = fs.statSync(plannedOutputPath)
        job.outputPath = plannedOutputPath
        job.outputSize = stat.size
      }

      job.status = 'completed'
      job.progress = 100
      job.stageMessage = 'Completed'
      job.completedAt = Date.now()
      this.recordHistory(job, 'completed', transcriptionId)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      const isCancelled = message === 'CANCELLED' || controller.signal.aborted
      if (plannedOutputPath && (!job.outputPath || !isCancelled)) {
        // Remove incomplete output file when failed or cancelled
        if (job.tool !== 'transcribe') {
          safeUnlink(plannedOutputPath)
        }
      }
      job.status = isCancelled ? 'cancelled' : 'failed'
      job.error = isCancelled ? undefined : message
      job.stageMessage = isCancelled ? 'Cancelled' : 'Failed'
      job.completedAt = Date.now()
      this.recordHistory(job, job.status)
    } finally {
      this.controllers.delete(job.id)
      this.emitNow()
    }
  }

  private recordHistory(
    job: ConversionJob,
    status: 'completed' | 'failed' | 'cancelled',
    transcriptionId?: string
  ): void {
    const durationMs =
      job.completedAt && job.startedAt ? Math.max(0, job.completedAt - job.startedAt) : 0
    this.db.addHistory({
      id: job.id,
      tool: job.tool,
      inputPath: job.inputPath,
      inputName: job.inputName,
      inputSize: job.inputSize,
      outputPath: job.outputPath ?? '',
      outputSize: job.outputSize ?? 0,
      targetFormat: job.targetFormat,
      status,
      error: job.error,
      durationMs,
      createdAt: Date.now(),
      transcriptionId
    })
  }
}

