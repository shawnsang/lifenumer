import { THEMES, type ThemeId } from '../theme/themes'

interface Props {
  theme: ThemeId
  onThemeChange: (t: ThemeId) => void
  onBack: () => void
}

export function Settings({ theme, onThemeChange, onBack }: Props) {
  return (
    <div className="page">
      <header className="topbar">
        <button className="topbar-link" onClick={onBack}>
          返回
        </button>
        <span className="topbar-title">设置</span>
        <span className="topbar-spacer" />
      </header>

      <main className="settings">
        <h2 className="section-title">主题</h2>
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={theme === t.id ? 'theme-item active' : 'theme-item'}
            onClick={() => onThemeChange(t.id)}
            aria-pressed={theme === t.id}
          >
            <span className="theme-name">{t.name}</span>
            <span className="theme-desc">{t.description}</span>
          </button>
        ))}
      </main>
    </div>
  )
}
