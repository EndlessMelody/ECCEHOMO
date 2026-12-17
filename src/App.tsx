import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { Button } from '@astryxdesign/core/Button'

export default function App() {
  return <Theme theme={neutralTheme}>
    <main className="stage"><Button label="Bắt đầu" variant="primary" /></main>
  </Theme>
}
