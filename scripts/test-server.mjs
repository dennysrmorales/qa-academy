// `npm run test:server`: the server's pytest suite.
import { spawnSync } from 'node:child_process'
import { serverDir, venvPython } from './serverPaths.mjs'

const r = spawnSync(venvPython, ['-m', 'pytest', '-q', ...process.argv.slice(2)], { cwd: serverDir, stdio: 'inherit' })
process.exit(r.status ?? 1)
