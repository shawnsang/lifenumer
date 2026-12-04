import { useEffect, useState } from 'react'
import { Home } from './ui/pages/Home'
import { Report } from './ui/pages/Report'
import { Settings } from './ui/pages/Settings'
import { DEFAULT_THEME, type ThemeId } from './ui/theme/themes'
import type { Birth } from './ui/types'

type View = 'home' | 'report' | 'settings'

export default function App() {
  const [view, setView] = useState<View>('home')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  if (view === 'settings') {
    return (
      <Settings
        theme={theme}
        onThemeChange={setTheme}
        onBack={() => setView('home')}
      />
    )
  }

  if (view === 'report' && birth) {
    return (
      <Report
        birth={birth}
        onBack={() => setView('home')}
        onOpenSettings={() => setView('settings')}
      />
    )
  }

  return (
    <Home
      onSubmit={(b) => {
        setBirth(b)
        setView('report')
      }}
      onOpenSettings={() => setView('settings')}
    />
  )
}
