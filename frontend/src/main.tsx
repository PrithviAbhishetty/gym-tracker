import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Geist, served with the app instead of from a font service, so it works offline.
import '@fontsource-variable/geist'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
