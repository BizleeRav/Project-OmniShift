export const IPC_CHANNELS = {
  // Files & Dialogs
  FILES_INSPECT: 'files:inspect',
  DIALOG_OPEN_FILES: 'dialog:open-files',
  DIALOG_SELECT_FOLDER: 'dialog:select-folder',
  DIALOG_SAVE_FILE: 'dialog:save-file',
  SHELL_OPEN_FOLDER: 'shell:open-folder',
  SHELL_SHOW_IN_FOLDER: 'shell:show-in-folder',
  SHELL_OPEN_PATH: 'shell:open-path',

  // Queue & Jobs
  QUEUE_ENQUEUE: 'queue:enqueue',
  QUEUE_CANCEL: 'queue:cancel',
  QUEUE_RETRY: 'queue:retry',
  QUEUE_REMOVE: 'queue:remove',
  QUEUE_CLEAR_FINISHED: 'queue:clear-finished',
  QUEUE_LIST: 'queue:list',
  QUEUE_UPDATED: 'queue:updated',

  // History & Stats
  HISTORY_LIST: 'history:list',
  HISTORY_DELETE: 'history:delete',
  HISTORY_CLEAR: 'history:clear',
  HISTORY_STATS: 'history:stats',

  // Settings & System Diagnostics
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SYSTEM_DIAGNOSTICS: 'system:diagnostics',
  SYSTEM_DETECT_OFFICE: 'system:detect-office',

  // Transcription & Whisper Models
  MODELS_LIST: 'models:list',
  MODELS_DOWNLOAD: 'models:download',
  MODELS_CANCEL_DOWNLOAD: 'models:cancel-download',
  MODELS_DELETE: 'models:delete',
  MODELS_PROGRESS: 'models:progress',
  TRANSCRIPTION_EXPORT: 'transcription:export',
  TRANSCRIPTION_GET_BY_JOB: 'transcription:get-by-job',
  TRANSCRIPTION_SAVE_EDITS: 'transcription:save-edits',

  // Auto-Updater
  UPDATER_GET_STATE: 'updater:get-state',
  UPDATER_CHECK: 'updater:check',
  UPDATER_DOWNLOAD: 'updater:download',
  UPDATER_INSTALL: 'updater:install',
  UPDATER_UPDATED: 'updater:updated'
} as const

