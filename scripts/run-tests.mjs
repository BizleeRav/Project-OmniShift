import { spawnSync } from 'child_process'
import { createRequire } from 'module'
import path from 'path'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const tsxCli = path.resolve('node_modules/tsx/dist/cli.mjs')

const result = spawnSync(
  electronPath,
  [tsxCli, '--tsconfig', 'tsconfig.node.json', 'tests/run-tests.ts'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1'
    }
  }
)

process.exit(result.status ?? 1)

