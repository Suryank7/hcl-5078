import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppProviders } from './app/providers'
import { AuthProvider } from './features/auth/AuthContext'

import './styles/global.css'
import App from './app/App'

// Apply the saved color theme before the first render.
try {
  if (window.localStorage.getItem('gatekeeper-theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark'
  }
} catch {
  // Ignore storage failures; the default light theme is used.
}

// Wire 401 handling to auth context lazily via a global hook.
// AuthProvider registers the handler on mount.

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppProviders>
  </StrictMode>,
)