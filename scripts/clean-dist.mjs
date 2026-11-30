import fs from 'fs'
import path from 'path'

const distDir = path.resolve('dist')
if (!fs.existsSync(distDir)) process.exit(0)

for (const entry of fs.readdirSync(distDir)) {
  if (/^OmniShift-Setup-.*\.exe$/i.test(entry)) continue
  const full = path.join(distDir, entry)
  fs.rmSync(full, { recursive: true, force: true })
}

console.log('Cleaned dist/ — kept only OmniShift-Setup-*.exe')
