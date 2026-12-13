import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import '@fontsource-variable/inter'
import './styles/global.css'
import './styles/board.css'
import './styles/pro.css'
import './styles/retention.css'
import './styles/coach150.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
