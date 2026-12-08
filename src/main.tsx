import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { registerSW } from 'virtual:pwa-register'
import { startUpdateChecks } from './pwa-updates'
import './styles.css'
import './theme.css'

let stopUpdateChecks: (() => void) | undefined
registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    stopUpdateChecks?.()
    if (registration) stopUpdateChecks = startUpdateChecks(registration)
  },
})
if (import.meta.hot) import.meta.hot.dispose(() => stopUpdateChecks?.())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
)
