import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './lib/app'
import { LangProvider } from './lib/i18n'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <LangProvider>
        <AppProvider>
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </AppProvider>
      </LangProvider>
    </BrowserRouter>
  </StrictMode>,
)
