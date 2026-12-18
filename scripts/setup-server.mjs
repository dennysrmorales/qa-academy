// `npm run setup:server`: create server/.venv and install the server's Python packages. Run once.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { serverDir, venvPython } from './serverPaths.mjs'

const run = (cmd, args) => spawnSync(cmd, args, { cwd: serverDir, stdio: 'inherit' }).status === 0

if (!existsSync(venvPython)) {
  const candidates = process.platform === 'win32' ? [['py', ['-3']], ['python', []]] : [['python3', []], ['python', []]]
  const ok = candidates.some(([cmd, pre]) => run(cmd, [...pre, '-m', 'venv', '.venv']))
  if (!ok) {
    console.error('Could not create a Python virtual environment. Install Python 3.11+ and try again.')
    process.exit(1)
  }
}
if (!run(venvPython, ['-m', 'pip', 'install', '-q', '-r', path.join(serverDir, 'requirements.txt')])) process.exit(1)
console.log('\n✓ QA Academy server is set up. Start everything with: npm run dev\n')
