import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { vigiarSessao } from './utils/sessao'

// Sessão expirada ou inválida → volta ao login
vigiarSessao()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)