// `npm start` (after the build): the QA Academy server alone, serving both the built app
// and the API on one address. This is how it would run when deployed.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { serverDir, SERVER_PORT, venvPython } from './serverPaths.mjs'

if (!existsSync(venvPython)) {
  console.error('The QA Academy server is not set up yet. Run: npm run setup:server')
  process.exit(1)
}
const host = process.env.HOST ?? '127.0.0.1'
console.log(`\nQA Academy: http://${host === '0.0.0.0' ? 'localhost' : host}:${SERVER_PORT}  (API docs at /docs)\n`)
const server = spawn(venvPython, ['-m', 'uvicorn', 'qa_server.main:app', '--host', host, '--port', String(SERVER_PORT)], { cwd: serverDir, stdio: 'inherit' })
server.on('exit', (code) => process.exit(code ?? 0))
process.on('SIGINT', () => server.kill())
