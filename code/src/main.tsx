import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { activarSincronizacionAutomatica } from './services/syncReports'

function OfflineSync() {
  React.useEffect(() => activarSincronizacionAutomatica(), [])
  return null
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <OfflineSync />
    <App />
  </React.StrictMode>,
)
