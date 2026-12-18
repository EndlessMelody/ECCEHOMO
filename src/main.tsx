import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { createNullVideo, createSilentAudio } from './adapters/nullMedia'
import { createBrowserReadingEnvironment } from './adapters/browserClock'
import { createSession } from './app/createSession'
import { acquireWriter, createSaveChannel } from './app/locks'
import { READ_HISTORY_KEY } from './contracts/preferences'
import { SaveToken } from './contracts/save'
import graphText from './content/mock/graph.json?raw'
import type { SavePort } from './ports/save'
import { IdbSaveStore } from './storage/idb'
import { MemorySaveStore } from './storage/memory'
import { createNullStage } from './stage/nullStage'
import { browserPreferences } from './storage/preferences'

const save: SavePort = typeof indexedDB === 'undefined' ? new MemorySaveStore() : new IdbSaveStore()

// Created once, outside render, so StrictMode's double render cannot make two sessions.
const session = createSession({
  graphText,
  media: {
    stage: createNullStage(), audio: createSilentAudio(), video: createNullVideo(),
    report: (code, cueId) => console.warn('Story media:', code, cueId),
  },
  // Synchronous read: the stored graphics tier is known before the first render, so the cathedral never remounts.
  reading: { ...createBrowserReadingEnvironment(), settingsStore: browserPreferences(), readStore: browserPreferences(READ_HISTORY_KEY) },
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
