// Paths shared by the dev/start/setup scripts.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const serverDir = path.join(root, 'server')
export const venvPython = path.join(serverDir, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
export const SERVER_PORT = Number(process.env.PORT ?? 8200)
