import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const sqliteDir = path.resolve('node_modules/better-sqlite3')
if (fs.existsSync(sqliteDir)) {
  console.log('Ensuring better-sqlite3 Electron v42.11.18 prebuild...')
  execSync('npx prebuild-install --runtime=electron --target=42.11.18', {
    cwd: sqliteDir,
    stdio: 'inherit'
  })
}

