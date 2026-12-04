import { useEffect, useState } from 'react'
import { Home } from './ui/pages/Home'
import { Report } from './ui/pages/Report'
import { Settings } from './ui/pages/Settings'
import { DEFAULT_THEME, type ThemeId } from './ui/theme/themes'
import type { Birth } from './ui/types'

type View = 'home' | 'report' | 'settings'
/** 设置页有两个入口（首页、报告页），返回时回到来源视图 */
type SettingsSource = 'home' | 'report'

export default function App() {
  const [view, setView] = useState<View>('home')
  const [settingsSource, setSettingsSource] = useState<SettingsSource>('home')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function openSettings(from: SettingsSource) {
    setSettingsSource(from)
    setView('settings')
  }

  if (view === 'settings') {
    return (
      <Settings
        theme={theme}
        onThemeChange={setTheme}
        onBack={() => setView(settingsSource)}
      />
    )
  }

  if (view === 'report' && birth) {
    return (
      <Report
        birth={birth}
        onBack={() => setView('home')}
        onOpenSettings={() => openSettings('report')}
      />
    )
  }

  return (
    <Home
      onSubmit={(b) => {
        setBirth(b)
        setView('report')
      }}
      onOpenSettings={() => openSettings('home')}
    />
  )
}
