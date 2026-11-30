import fs from 'fs'
import path from 'path'
import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } from 'electron'
import {
  AUDIO_EXTENSIONS,
  IMAGE_EXTENSIONS,
  VIDEO_EXTENSIONS,
  getExtension,
  suggestToolForExtension
} from '@shared/formats'
import { IPC_CHANNELS } from '@shared/ipcChannels'
import type {
  AppSettings,
  EnqueueJobRequest,
  InspectedFile,
  SystemDiagnostics,
  ToolKind,
  TranscriptionSegment,
  WhisperModelId
} from '@shared/types'
import { OmniDatabase } from './database'
import { detectOfficeCapabilities } from './engines/documentEngine'
import { inspectImage } from './engines/imageEngine'
import { getFfmpegPath, getFfprobePath, probeMedia } from './engines/mediaProbe'
import { WhisperModelManager } from './engines/transcription/modelManager'
import { QueueManager, formatSrt, formatVtt } from './queueManager'
import { validateInputPath, validateOutputDir } from './security'
import { AppUpdaterService } from './updater'

export function registerIpcHandlers(params: {
  mainWindow: BrowserWindow
  db: OmniDatabase
  queue: QueueManager
  modelManager: WhisperModelManager
  updater: AppUpdaterService
  defaultOutputDir: string
}): void {
  const { mainWindow, db, queue, modelManager, updater, defaultOutputDir } = params

  const buildDiagnostics = async (): Promise<SystemDiagnostics> => {
    const settings = db.getSettings()
    const ffmpegPath = getFfmpegPath()
    const ffprobePath = getFfprobePath()
    const office = await detectOfficeCapabilities(settings.libreOfficePath)
    let whisperAddonAvailable = false
    try {
      require.resolve('@kutalia/whisper-node-addon')
      whisperAddonAvailable = true
    } catch {
      whisperAddonAvailable = false
    }

    return {
      platform: process.platform,
      arch: process.arch,
      ffmpegAvailable: Boolean(ffmpegPath),
      ffmpegPath,
      ffprobeAvailable: Boolean(ffprobePath),
      sharpAvailable: true,
      heicAvailable: true,
      msOfficeAvailable: office.msOfficeAvailable,
      msOfficeApps: office.msOfficeApps,
      libreOfficeAvailable: office.libreOfficeAvailable,
      libreOfficePath: office.libreOfficePath,
      whisperAddonAvailable,
      modelsDir: modelManager.getModelsDir(),
      defaultOutputDir
    }
  }

  ipcMain.handle(IPC_CHANNELS.FILES_INSPECT, async (_event, rawPaths: unknown) => {
    if (!Array.isArray(rawPaths)) {
      throw new Error('Expected array of file paths.')
    }
    const results: InspectedFile[] = []

    for (const raw of rawPaths.slice(0, 100)) {
      try {
        const validPath = validateInputPath(raw)
        const stat = fs.statSync(validPath)
        const ext = getExtension(validPath)
        const inspected: InspectedFile = {
          path: validPath,
          name: path.basename(validPath),
          ext,
          size: stat.size,
          directory: path.dirname(validPath),
          suggestedTool: suggestToolForExtension(ext)
        }

        if (VIDEO_EXTENSIONS.includes(ext) || AUDIO_EXTENSIONS.includes(ext)) {
          try {
            inspected.media = await probeMedia(validPath)
          } catch (probeErr) {
            inspected.error =
              probeErr instanceof Error ? probeErr.message : 'Unable to probe media metadata.'
          }
        } else if (IMAGE_EXTENSIONS.includes(ext)) {
          try {
            inspected.image = await inspectImage(validPath)
          } catch (imgErr) {
            inspected.error =
              imgErr instanceof Error ? imgErr.message : 'Unable to inspect image metadata.'
          }
        }

        results.push(inspected)
      } catch (err) {
        if (typeof raw === 'string' && raw.trim()) {
          results.push({
            path: raw,
            name: path.basename(raw),
            ext: getExtension(raw),
            size: 0,
            directory: path.dirname(raw),
            suggestedTool: null,
            error: err instanceof Error ? err.message : 'Invalid file'
          })
        }
      }
    }

    return results
  })

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_OPEN_FILES,
    async (
      _event,
      options?: { filters?: Array<{ name: string; extensions: string[] }>; multi?: boolean }
    ) => {
      const properties: Electron.OpenDialogOptions['properties'] = ['openFile']
      if (options?.multi !== false) {
        properties.push('multiSelections')
      }
      const res = await dialog.showOpenDialog(mainWindow, {
        properties,
        filters: options?.filters
      })
      return res.canceled ? [] : res.filePaths
    }
  )

  ipcMain.handle(IPC_CHANNELS.DIALOG_SELECT_FOLDER, async (_event, defaultPath?: string) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : defaultOutputDir
    })
    return res.canceled ? null : res.filePaths[0] ?? null
  })

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_FILE,
    async (
      _event,
      defaultPath: string,
      filters: Array<{ name: string; extensions: string[] }>
    ) => {
      const res = await dialog.showSaveDialog(mainWindow, {
        defaultPath,
        filters
      })
      return res.canceled ? null : res.filePath ?? null
    }
  )

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_FOLDER, async (_event, rawFolder: string) => {
    const valid = validateOutputDir(rawFolder, defaultOutputDir)
    const err = await shell.openPath(valid)
    if (err) throw new Error(err)
  })

  ipcMain.handle(IPC_CHANNELS.SHELL_SHOW_IN_FOLDER, async (_event, rawFile: string) => {
    const valid = validateInputPath(rawFile)
    shell.showItemInFolder(valid)
  })

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_PATH, async (_event, rawFile: string) => {
    const valid = validateInputPath(rawFile)
    const err = await shell.openPath(valid)
    if (err) throw new Error(err)
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_ENQUEUE, (_event, request: EnqueueJobRequest) => {
    return queue.enqueue(request)
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_CANCEL, (_event, jobId: string) => {
    queue.cancel(String(jobId))
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_RETRY, (_event, jobId: string) => {
    queue.retry(String(jobId))
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_REMOVE, (_event, jobId: string) => {
    queue.remove(String(jobId))
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_CLEAR_FINISHED, () => {
    queue.clearFinished()
  })

  ipcMain.handle(IPC_CHANNELS.QUEUE_LIST, () => {
    return queue.listJobs()
  })

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_LIST,
    (_event, options?: { limit?: number; tool?: ToolKind | 'all'; search?: string }) => {
      return db.listHistory(options)
    }
  )

  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE, (_event, id: string) => {
    db.deleteHistory(String(id))
  })

  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, () => {
    db.clearHistory()
  })

  ipcMain.handle(IPC_CHANNELS.HISTORY_STATS, () => {
    return db.getHistoryStats()
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => {
    return db.getSettings()
  })

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_UPDATE,
    (_event, patch: Partial<AppSettings> & { cloudApiKeyPlain?: string }) => {
      const { cloudApiKeyPlain, ...rest } = patch
      if (typeof cloudApiKeyPlain === 'string') {
        if (cloudApiKeyPlain.trim() === '') {
          db.setRawSetting('cloudApiKeyEncrypted', '')
        } else if (safeStorage.isEncryptionAvailable()) {
          const encrypted = safeStorage.encryptString(cloudApiKeyPlain.trim()).toString('base64')
          db.setRawSetting('cloudApiKeyEncrypted', encrypted)
        } else {
          db.setRawSetting('cloudApiKeyEncrypted', Buffer.from(cloudApiKeyPlain.trim(), 'utf8').toString('base64'))
        }
      }
      return db.updateSettings(rest)
    }
  )

  ipcMain.handle(IPC_CHANNELS.SYSTEM_DIAGNOSTICS, buildDiagnostics)
  ipcMain.handle(IPC_CHANNELS.SYSTEM_DETECT_OFFICE, buildDiagnostics)

  ipcMain.handle(IPC_CHANNELS.MODELS_LIST, () => {
    return modelManager.listModels()
  })

  ipcMain.handle(IPC_CHANNELS.MODELS_DOWNLOAD, async (_event, modelId: WhisperModelId) => {
    await modelManager.downloadModel(modelId)
  })

  ipcMain.handle(IPC_CHANNELS.MODELS_CANCEL_DOWNLOAD, (_event, modelId: WhisperModelId) => {
    modelManager.cancelDownload(modelId)
  })

  ipcMain.handle(IPC_CHANNELS.MODELS_DELETE, (_event, modelId: WhisperModelId) => {
    modelManager.deleteModel(modelId)
  })

  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_GET_BY_JOB, (_event, jobId: string) => {
    return db.getTranscriptionByJob(String(jobId))
  })

  ipcMain.handle(
    IPC_CHANNELS.TRANSCRIPTION_SAVE_EDITS,
    (_event, id: string, segments: TranscriptionSegment[]) => {
      return db.updateTranscriptionSegments(String(id), segments)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TRANSCRIPTION_EXPORT,
    async (_event, id: string, format: 'txt' | 'srt' | 'vtt', targetPath?: string) => {
      const record = db.getTranscriptionByJob(String(id))
      if (!record) {
        throw new Error('Transcription record not found.')
      }

      const content =
        format === 'srt'
          ? formatSrt(record.segments)
          : format === 'vtt'
            ? formatVtt(record.segments)
            : record.fullText

      let finalPath = targetPath
      if (!finalPath) {
        const defaultName = `${path.basename(record.inputPath, path.extname(record.inputPath))}.${format}`
        const res = await dialog.showSaveDialog(mainWindow, {
          defaultPath: path.join(path.dirname(record.inputPath), defaultName),
          filters: [{ name: format.toUpperCase(), extensions: [format] }]
        })
        if (res.canceled || !res.filePath) {
          throw new Error('Export cancelled.')
        }
        finalPath = res.filePath
      }

      const outDir = validateOutputDir(path.dirname(finalPath), app.getPath('documents'))
      const safeOut = path.join(outDir, path.basename(finalPath))
      fs.writeFileSync(safeOut, content, 'utf8')
      return safeOut
    }
  )

  ipcMain.handle(IPC_CHANNELS.UPDATER_GET_STATE, () => {
    return updater.getState()
  })

  ipcMain.handle(IPC_CHANNELS.UPDATER_CHECK, () => {
    return updater.checkForUpdates(false)
  })

  ipcMain.handle(IPC_CHANNELS.UPDATER_DOWNLOAD, () => {
    return updater.downloadUpdate()
  })

  ipcMain.handle(IPC_CHANNELS.UPDATER_INSTALL, () => {
    updater.quitAndInstall()
  })
}

