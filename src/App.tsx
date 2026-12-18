import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import type { SessionView } from './contracts/view'
import { CathedralEnvironment } from './stage/cathedral/CathedralEnvironment'
import { GameShell } from './ui/GameShell'

export default function App({ session }: { session: SessionView }) {
  return <Theme theme={neutralTheme} mode="dark">
    <GameShell session={session} Environment={CathedralEnvironment} />
  </Theme>
}
