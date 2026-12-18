// `npm run dev`: the app (Vite) and the QA Academy server (FastAPI) together.
// Vite forwards /api to the server, so you still open one address.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { root, SERVER_PORT, venvPython } from './serverPaths.mjs'

const children = []
let stopping = false

function killTree(child) {
  if (child.exitCode !== null) return
  // uvicorn --reload runs a child process; on Windows kill() would leave it holding the port.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGTERM')
}

function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const c of children) killTree(c)
  process.exit(code)
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

if (existsSync(venvPython)) {
  const server = spawn(
    venvPython,
    ['-m', 'uvicorn', 'qa_server.main:app', '--host', '127.0.0.1', '--port', String(SERVER_PORT), '--reload', '--reload-dir', 'qa_server'],
    { cwd: path.join(root, 'server'), stdio: 'inherit' },
  )
  children.push(server)
  server.on('exit', (code) => {
    if (!stopping) console.warn(`\n⚠ The QA Academy server stopped (exit ${code}). Progress stays in the browser until you restart npm run dev.\n`)
  })
} else {
  console.warn('\n⚠ The QA Academy server is not set up yet, so progress will stay in the browser.')
  console.warn('  Run once:  npm run setup:server   then start npm run dev again.\n')
}

const app = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' })
children.push(app)
app.on('exit', (code) => stop(code ?? 0))
