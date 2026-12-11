import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import './index.css'
import App from './App'
import { configureSqlWasm } from './lab/db/sql'

configureSqlWasm(wasmUrl)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
