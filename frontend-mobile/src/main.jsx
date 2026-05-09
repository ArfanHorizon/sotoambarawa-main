import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import OnlineStore from './pages/OnlineStore.jsx'

// Route: #/order → Public Online Store (no POS access)
// Route: anything else → POS App (protected by PIN)
const isOnlineStore = window.location.hash.startsWith('#/order')

// Listen for hash changes to handle navigation
window.addEventListener('hashchange', () => {
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isOnlineStore ? <OnlineStore /> : <App />}
  </StrictMode>,
)
