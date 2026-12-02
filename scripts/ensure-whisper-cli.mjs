import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const WHISPER_ZIP_URL =
  'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip'

const targetDir = path.resolve('resources/whisper')
const requiredFiles = ['whisper-cli.exe', 'whisper.dll', 'ggml.dll', 'ggml-base.dll']

function hasAllRequired() {
  return requiredFiles.every((f) => fs.existsSync(path.join(targetDir, f)))
}

async function main() {
  if (process.platform !== 'win32') {
    console.log('Skipping Windows whisper-cli provisioning on non-win32 platform.')
    return
  }

  if (hasAllRequired()) {
    console.log('whisper-cli.exe and required DLLs already present in resources/whisper.')
    return
  }

  fs.mkdirSync(targetDir, { recursive: true })
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnishift-wcli-'))
  const zipPath = path.join(tmpDir, 'whisper-bin-x64.zip')
  const extractDir = path.join(tmpDir, 'extracted')

  try {
    console.log('Downloading official whisper.cpp Windows x64 binaries (b5907)...')
    let buf = null
    let lastErr = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const resp = await fetch(WHISPER_ZIP_URL, {
          redirect: 'follow',
          headers: { 'User-Agent': 'OmniShift/1.0' }
        })
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`)
        }
        buf = Buffer.from(await resp.arrayBuffer())
        break
      } catch (err) {
        lastErr = err
        console.warn(`Download attempt ${attempt} failed:`, err?.message || err)
        if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * attempt))
      }
    }
    if (!buf) {
      throw new Error(`Failed to download whisper-bin-x64.zip: ${lastErr?.message || lastErr}`)
    }
    console.log(`Downloaded whisper-bin-x64.zip (${buf.length} bytes). Extracting...`)
    fs.writeFileSync(zipPath, buf)

    fs.mkdirSync(extractDir, { recursive: true })
    try {
      execFileSync('tar.exe', ['-xf', zipPath, '-C', extractDir], {
        windowsHide: true,
        stdio: 'inherit'
      })
    } catch (tarErr) {
      console.warn('tar.exe extraction failed, falling back to Expand-Archive:', tarErr?.message || tarErr)
      execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`
        ],
        { windowsHide: true, stdio: 'inherit' }
      )
    }

    const releaseDir = fs.existsSync(path.join(extractDir, 'Release'))
      ? path.join(extractDir, 'Release')
      : extractDir

    for (const entry of fs.readdirSync(releaseDir)) {
      const keep =
        entry === 'whisper-cli.exe' ||
        entry === 'whisper.dll' ||
        entry === 'ggml.dll' ||
        entry === 'ggml-base.dll' ||
        /^ggml-cpu-.*\.dll$/i.test(entry)
      if (!keep) continue
      fs.copyFileSync(path.join(releaseDir, entry), path.join(targetDir, entry))
    }

    if (!hasAllRequired()) {
      throw new Error('whisper-cli provisioning completed but required files are missing.')
    }
    console.log('Provisioned whisper-cli.exe into resources/whisper successfully.')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error('Failed to ensure whisper-cli:', err)
  process.exit(1)
})
