import fs from 'fs'
import path from 'path'
import { app, BrowserWindow, safeStorage } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { IPC_CHANNELS } from '@shared/ipcChannels'
import { OmniDatabase } from './database'
import { WhisperModelManager } from './engines/transcription/modelManager'
import { registerIpcHandlers } from './ipcHandlers'
import { QueueManager } from './queueManager'
import { AppUpdaterService } from './updater'

let mainWindow: BrowserWindow | null = null
let db: OmniDatabase | null = null
let queueRef: QueueManager | null = null

function createWindow(): BrowserWindow {
  const iconPath = path.join(app.getAppPath(), 'resources', 'icon.png')
  const win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 980,
    minHeight: 660,
    show: false,
    backgroundColor: '#0B0D11',
    title: 'OmniShift',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0B0D11',
      symbolColor: '#98A2B3',
      height: 40
    },
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  })

  win.on('ready-to-show', () => {
    win.show()
  })

  // Prevent arbitrary external navigations inside the app window
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    if (url.startsWith('file://')) return
    event.preventDefault()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  return win
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.omnishift.desktop')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const userDataDir = app.getPath('userData')
  const defaultOutputDir = path.join(app.getPath('documents'), 'OmniShift Output')
  const dbPath = path.join(userDataDir, 'omnishift.db')
  const modelsDir = path.join(userDataDir, 'models')

  db = new OmniDatabase(dbPath, defaultOutputDir)
  const modelManager = new WhisperModelManager(modelsDir)

  const getDecryptedCloudKey = (): string | null => {
    const enc = db?.getRawSetting('cloudApiKeyEncrypted')
    if (!enc) return null
    try {
      const buf = Buffer.from(enc, 'base64')
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(buf)
      }
      return buf.toString('utf8')
    } catch {
      return null
    }
  }

  const queue = new QueueManager({
    db,
    modelManager,
    defaultOutputDir,
    getDecryptedCloudKey
  })
  queueRef = queue

  const updater = new AppUpdaterService()

  mainWindow = createWindow()

  registerIpcHandlers({
    mainWindow,
    db,
    queue,
    modelManager,
    updater,
    defaultOutputDir
  })

  queue.subscribe((jobs) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.QUEUE_UPDATED, jobs)
    }
  })

  modelManager.subscribe((models) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.MODELS_PROGRESS, models)
    }
  })

  updater.subscribe((updateState) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.UPDATER_UPDATED, updateState)
    }
  })

  updater.scheduleStartupCheck()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    queueRef?.dispose()
    db?.close()
    app.quit()
  }
})
