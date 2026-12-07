import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/pwaInstall'
import { initPwaUpdates } from './lib/pwaUpdate'
import './index.css'
import App from './App.tsx'

initPwaUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
