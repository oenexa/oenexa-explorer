import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

if (typeof window !== 'undefined') {
  const savedTheme = localStorage.getItem('onxc_theme') || localStorage.getItem('oen_theme')
  document.documentElement.setAttribute('data-theme', savedTheme || 'dark')
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
