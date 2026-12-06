import { useEffect, useState } from 'react'
import {
  clearApiKey,
  getSettings,
  hasApiKey,
  setApiKey,
  testConnection,
  updateSettings,
} from '../../llm/client'
import { PROVIDERS } from '../../llm/providers'
import { THEMES, type ThemeId } from '../theme/themes'

interface Props {
  theme: ThemeId
  onThemeChange: (t: ThemeId) => void
  onBack: () => void
}

export function Settings({ theme, onThemeChange, onBack }: Props) {
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKeyValue] = useState('')
  const [keyStored, setKeyStored] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const [settings, stored] = await Promise.all([getSettings(), hasApiKey()])
        if (!alive) return
        setBaseUrl(settings.baseUrl)
        setModel(settings.model)
        setKeyStored(stored)
      } catch (e) {
        if (!alive) return
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (alive) setLoaded(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  function pickProvider(id: string) {
    const preset = PROVIDERS.find((p) => p.id === id)
    if (preset && preset.baseUrl) {
      setBaseUrl(preset.baseUrl)
    }
    setError(null)
  }

  /**
   * 保存模型配置。
   *
   * 接口地址在前端先拦一道：Rust 侧对空地址是放行的（会把空地址原样写进存储），
   * 那样用户点了保存会「静默成功」，直到生成画像才报「尚未配置接口地址」。
   * 这里提前拦下并给出中文提示，模型名的空值校验仍交给 Rust，避免两处重复报错。
   */
  async function handleSave() {
    setMessage(null)
    setError(null)
    const trimmedBaseUrl = baseUrl.trim()
    if (!trimmedBaseUrl) {
      setError('接口地址不能为空，请填写或选择服务商')
      return
    }
    if (!trimmedBaseUrl.startsWith('https://')) {
      setError('接口地址必须以 https:// 开头')
      return
    }
    try {
      await updateSettings({ baseUrl: trimmedBaseUrl, model: model.trim(), theme })
      setMessage('配置已保存')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleSaveKey() {
    setMessage(null)
    setError(null)
    try {
      await setApiKey(apiKey.trim())
      setApiKeyValue('')
      setKeyStored(true)
      setMessage('密钥已保存到系统钥匙串')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleClearKey() {
    setMessage(null)
    setError(null)
    try {
      await clearApiKey()
      setKeyStored(false)
      setMessage('密钥已清除')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleTest() {
    setMessage(null)
    setError(null)
    setBusy(true)
    try {
      const result = await testConnection()
      setMessage(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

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
        <div className="theme-list">
          {THEMES.map((t) => (
            <button
              key={t.id}
              className={theme === t.id ? 'theme-row active' : 'theme-row'}
              onClick={() => onThemeChange(t.id)}
              aria-pressed={theme === t.id}
            >
              <span className="theme-name">{t.name}</span>
              <span className="theme-desc">{t.description}</span>
              <span className="theme-mark" aria-hidden="true" />
            </button>
          ))}
        </div>

        <h2 className="section-title">模型服务</h2>
        <label className="field-label" htmlFor="provider">
          服务商预设
        </label>
        <select
          id="provider"
          className="field-input"
          value=""
          onChange={(e) => pickProvider(e.target.value)}
        >
          <option value="">选择预设（会覆盖接口地址）</option>
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <label className="field-label" htmlFor="baseurl">
          接口地址
        </label>
        <input
          id="baseurl"
          className="field-input"
          type="url"
          placeholder="https://api.deepseek.com/v1"
          value={baseUrl}
          disabled={!loaded}
          onChange={(e) => {
            setBaseUrl(e.target.value)
            setError(null)
          }}
        />

        <label className="field-label" htmlFor="model">
          模型名
        </label>
        <input
          id="model"
          className="field-input"
          type="text"
          placeholder="按服务商文档填写，例如 deepseek-chat"
          value={model}
          disabled={!loaded}
          onChange={(e) => {
            setModel(e.target.value)
            setError(null)
          }}
        />

        <label className="field-label" htmlFor="apikey">
          API key
        </label>
        <input
          id="apikey"
          className="field-input"
          type="password"
          placeholder={keyStored ? '已保存在系统钥匙串' : '粘贴服务商给的 key'}
          value={apiKey}
          disabled={!loaded}
          onChange={(e) => setApiKeyValue(e.target.value)}
        />
        {/* 钥匙串里的密钥永远读不回来，界面只给「有没有配」的状态，不显示 key 本身 */}
        {keyStored && <p className="field-note">密钥已配置，保存在系统钥匙串</p>}
        <div className="settings-actions">
          <button className="secondary-button" onClick={handleSaveKey}>
            保存密钥
          </button>
          <button className="secondary-button" onClick={handleClearKey}>
            清除密钥
          </button>
          <button className="secondary-button" onClick={handleTest} disabled={busy}>
            测试连接
          </button>
        </div>

        <button className="primary-button" onClick={handleSave}>
          保存配置
        </button>

        {message && <p className="field-note">{message}</p>}
        {error && <p className="field-error">{error}</p>}
      </main>
    </div>
  )
}
