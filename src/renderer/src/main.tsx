import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from '@renderer/ui/App'
import '@renderer/ui/base.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

