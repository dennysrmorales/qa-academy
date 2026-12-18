import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import './index.css'
import App from './App'
import { configureSqlWasm } from './lab/db/sql'
import { createServerSync } from './store/serverSync'

configureSqlWasm(wasmUrl)

// Save progress to the local QA Academy server (server/). Set VITE_SERVER_SYNC=off for a
// build without a server; progress then stays in the browser only.
if (import.meta.env.VITE_SERVER_SYNC !== 'off') void createServerSync().start()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
