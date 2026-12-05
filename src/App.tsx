import { useCallback, useEffect, useRef, useState } from 'react'
import { Home } from './ui/pages/Home'
import { Report } from './ui/pages/Report'
import { Settings } from './ui/pages/Settings'
import { DEFAULT_THEME, THEMES, type ThemeId } from './ui/theme/themes'
import type { Birth } from './ui/types'
import { getSettings, updateSettings } from './llm/client'

type View = 'home' | 'report' | 'settings'
/** 设置页有两个入口（首页、报告页），返回时回到来源视图 */
type SettingsSource = 'home' | 'report'

/**
 * 配置存储里的 theme 是普通字符串，不保证是已知主题。
 * 只认主题清单里的 id，非法值静默回落到默认主题，不让界面失去主题样式。
 */
function isThemeId(value: string): value is ThemeId {
  return THEMES.some((t) => t.id === value)
}

export default function App() {
  const [view, setView] = useState<View>('home')
  const [settingsSource, setSettingsSource] = useState<SettingsSource>('home')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const themeChangedRef = useRef(false)

  // 启动时从应用配置存储恢复主题
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const settings = await getSettings()
        if (!alive || themeChangedRef.current) return
        if (isThemeId(settings.theme)) {
          setTheme(settings.theme)
        }
      } catch {
        // 非 Tauri 环境或读配置失败：保留默认主题，不打扰用户
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  /**
   * 切主题同时写回配置存储。
   * 必须「读改写」：直接写空地址会抹掉用户已填的接口地址与模型名。
   * 读改写走 updateSettings 的串行链，避免与设置页的保存互相覆盖。
   */
  const changeTheme = useCallback((next: ThemeId) => {
    themeChangedRef.current = true
    setTheme(next)
    void updateSettings({ theme: next }).catch(() => {
      // 写回失败不影响本次切换
    })
  }, [])

  function openSettings(from: SettingsSource) {
    setSettingsSource(from)
    setView('settings')
  }

  if (view === 'settings') {
    return (
      <Settings theme={theme} onThemeChange={changeTheme} onBack={() => setView(settingsSource)} />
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
