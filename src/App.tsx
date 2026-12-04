import { useEffect, useState } from 'react'
import { Home } from './ui/pages/Home'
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
        onBack={() => setView(birth ? 'report' : 'home')}
      />
    )
  }

  if (view === 'report' && birth) {
    return (
      <main className="app">
        <p>报告页将在下一个任务完成</p>
        <button className="topbar-link" onClick={() => setView('home')}>
          返回首页
        </button>
      </main>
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
