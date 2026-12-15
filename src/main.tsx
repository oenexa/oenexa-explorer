import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { readStorage } from './utils/storage'

if (typeof window !== 'undefined') {
  const savedTheme = readStorage('onxc_theme') || readStorage('oen_theme')
  document.documentElement.setAttribute('data-theme', savedTheme === 'light' ? 'light' : 'dark')
}

const rootEl = document.getElementById('root')
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}
