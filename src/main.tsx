import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { createSession } from './app/createSession'
import graph from './content/mock/graph.json'

// Created once, outside render, so StrictMode's double render cannot make two sessions.
const session = createSession({ graph, newRunId: () => crypto.randomUUID() })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
)
