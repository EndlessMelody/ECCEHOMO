import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { createBrowserReadingEnvironment } from './adapters/browserClock'
import { createSession } from './app/createSession'
import { acquireWriter, createSaveChannel } from './app/locks'
import { SaveToken } from './contracts/save'
import graphText from './content/mock/graph.json?raw'
import type { SavePort } from './ports/save'
import { IdbSaveStore } from './storage/idb'
import { MemorySaveStore } from './storage/memory'

const save: SavePort = typeof indexedDB === 'undefined' ? new MemorySaveStore() : new IdbSaveStore()

// Created once, outside render, so StrictMode's double render cannot make two sessions.
const session = createSession({
  graphText,
  reading: createBrowserReadingEnvironment(),
  newRunId: () => crypto.randomUUID(),
  save,
  meta: { buildId: SaveToken.catch('dev').parse(import.meta.env.VITE_BUILD_ID) },
  writer: acquireWriter(),
  channel: createSaveChannel(),
})

// Best effort only: Continue never depends on this write landing.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') session.flush() })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
)
