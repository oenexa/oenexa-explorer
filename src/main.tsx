import './lib/zodConfig'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { applyTheme, getStoredThemeMode } from './hooks/useTheme'

if (typeof window !== 'undefined') {
  applyTheme(getStoredThemeMode())
}

const rootEl = document.getElementById('root')
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}
