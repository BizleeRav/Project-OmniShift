import { createRequire } from 'module'

const require = createRequire(import.meta.url)

interface WorkerPayload {
  wavPath: string
  modelPath: string
  language: 'auto' | 'id' | 'en'
}

function loadWhisperModule(): {
  transcribe: (opts: Record<string, unknown>) => Promise<{ transcription: unknown[] }>
} {
  const resolved = require.resolve('@kutalia/whisper-node-addon').replace('app.asar', 'app.asar.unpacked')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(resolved)
}

async function run(payload: WorkerPayload): Promise<void> {
  const whisper = loadWhisperModule()
  const result = await whisper.transcribe({
    fname_inp: payload.wavPath,
    model: payload.modelPath,
    language: payload.language,
    translate: false,
    no_prints: true,
    no_timestamps: false,
    use_gpu: true,
    progress_callback: (progress: unknown) => {
      const num = typeof progress === 'number' ? progress : Number(progress)
      if (Number.isFinite(num) && process.parentPort) {
        process.parentPort.postMessage({ type: 'progress', value: num })
      }
    }
  })

  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'done', result })
  }
}

if (process.parentPort) {
  process.parentPort.on('message', (event) => {
    const payload = event.data as WorkerPayload
    run(payload).catch((err) => {
      process.parentPort.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : String(err)
      })
    })
  })
}

