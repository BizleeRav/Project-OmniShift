import { spawnSync } from 'child_process'
import path from 'path'

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE

const cli = path.resolve('node_modules/electron-vite/bin/electron-vite.js')
const result = spawnSync(process.execPath, [cli, 'dev'], {
  stdio: 'inherit',
  env
})

process.exit(result.status ?? 0)

