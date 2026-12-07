import { useEffect, useRef, useState } from 'react'
import { getSettings, hasApiKey, setApiKey, testConnection, updateSettings } from '../../llm/client'
import { PROVIDERS } from '../../llm/providers'
import { THEMES, type ThemeId } from '../theme/themes'

interface Props {
  theme: ThemeId
  onThemeChange: (t: ThemeId) => void
  onBack: () => void
}

/** 停止输入多久后落盘。密钥写钥匙串比写配置重一些，给它更长的窗口 */
const SETTINGS_DEBOUNCE_MS = 600
const KEY_DEBOUNCE_MS = 800

/**
 * 校验当前输入。返回中文提示，合法时返回 null。
 *
 * 接口地址为空在保存时是放行的（Rust 侧允许空地址，代表「还没配」），
 * 但要测试连接就必须是完整可用的配置，所以这里按用途分两档。
 */
function checkBaseUrl(baseUrl: string, model: string, forTest: boolean): string | null {
  const url = baseUrl.trim()
  if (!url) {
    return forTest ? '接口地址不能为空，请填写或选择服务商' : null
  }
  if (!url.startsWith('https://')) {
    return '接口地址必须以 https:// 开头'
  }
  if (!model.trim()) {
    return '模型名不能为空'
  }
  return null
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

  /** 输入的最新值：防抖回调与卸载补写都读它，不依赖闭包里的旧 state */
  const fields = useRef({ baseUrl: '', model: '', apiKey: '' })
  /** 有改动还没落盘的字段；没改过就不必重复写 */
  const dirty = useRef({ settings: false, key: false })
  const settingsTimer = useRef<number | null>(null)
  const keyTimer = useRef<number | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    let mounted = true
    // 严格模式下 effect 会先卸载再重挂，卸载时置过的标志要在这里重新打开
    alive.current = true
    void (async () => {
      try {
        const [settings, stored] = await Promise.all([getSettings(), hasApiKey()])
        if (!mounted) return
        fields.current.baseUrl = settings.baseUrl
        fields.current.model = settings.model
        setBaseUrl(settings.baseUrl)
        setModel(settings.model)
        setKeyStored(stored)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (mounted) setLoaded(true)
      }
    })()
    return () => {
      mounted = false
      alive.current = false
      // 离开页面时还在防抖窗口里的输入不能丢：直接补写一次，不碰 state
      void flush().catch(() => undefined)
    }
    // 只在挂载/卸载时跑一次；flush 读的是 ref，不受重渲染影响
  }, [])

  function cancelTimers(): void {
    if (settingsTimer.current !== null) {
      window.clearTimeout(settingsTimer.current)
      settingsTimer.current = null
    }
    if (keyTimer.current !== null) {
      window.clearTimeout(keyTimer.current)
      keyTimer.current = null
    }
  }

  /**
   * 把接口地址与模型名写回配置存储。
   *
   * 用户还在输入途中（地址只敲了一半、模型名还没填）时先不写：
   * 写下去会被存储拒绝，而静默失败比晚点保存更容易让人以为已经存好了。
   */
  async function persistSettings(): Promise<void> {
    const { baseUrl: url, model: name } = fields.current
    const trimmedUrl = url.trim()
    const trimmedModel = name.trim()
    if (checkBaseUrl(trimmedUrl, trimmedModel, false)) return
    await updateSettings({ baseUrl: trimmedUrl, model: trimmedModel })
    // 写入途中用户可能又改了输入：只有落盘的值仍是最新的，才算没有待写内容
    if (fields.current.baseUrl.trim() === trimmedUrl && fields.current.model.trim() === trimmedModel) {
      dirty.current.settings = false
    }
  }

  /** 把输入框里的密钥写进系统钥匙串；成功后清空输入框，密钥不留在界面上 */
  async function persistKey(): Promise<void> {
    const key = fields.current.apiKey.trim()
    if (!key) return
    await setApiKey(key)
    if (fields.current.apiKey.trim() !== key) return
    dirty.current.key = false
    fields.current.apiKey = ''
    if (alive.current) {
      setApiKeyValue('')
      setKeyStored(true)
    }
  }

  /** 立刻落盘所有未保存的输入（失焦、点测试连接、离开页面时调用） */
  async function flush(): Promise<void> {
    cancelTimers()
    if (dirty.current.settings) await persistSettings()
    if (dirty.current.key) await persistKey()
  }

  function reportFailure(e: unknown): void {
    if (!alive.current) return
    setError(e instanceof Error ? e.message : String(e))
  }

  function scheduleSettings(): void {
    dirty.current.settings = true
    if (settingsTimer.current !== null) window.clearTimeout(settingsTimer.current)
    settingsTimer.current = window.setTimeout(() => {
      settingsTimer.current = null
      void persistSettings().catch(reportFailure)
    }, SETTINGS_DEBOUNCE_MS)
  }

  function scheduleKey(): void {
    dirty.current.key = true
    if (keyTimer.current !== null) window.clearTimeout(keyTimer.current)
    keyTimer.current = window.setTimeout(() => {
      keyTimer.current = null
      void persistKey().catch(reportFailure)
    }, KEY_DEBOUNCE_MS)
  }

  function onBaseUrlChange(value: string): void {
    fields.current.baseUrl = value
    setBaseUrl(value)
    setError(null)
    scheduleSettings()
  }

  function onModelChange(value: string): void {
    fields.current.model = value
    setModel(value)
    setError(null)
    scheduleSettings()
  }

  function onKeyChange(value: string): void {
    fields.current.apiKey = value
    setApiKeyValue(value)
    setError(null)
    scheduleKey()
  }

  function pickProvider(id: string): void {
    const preset = PROVIDERS.find((p) => p.id === id)
    if (preset && preset.baseUrl) {
      onBaseUrlChange(preset.baseUrl)
    }
    setError(null)
  }

  function onBlur(): void {
    void flush().catch(reportFailure)
  }

  /**
   * 测试连接。
   *
   * 先把界面上还没落盘的输入写完再发请求：test_connection 读的是存储里的配置，
   * 不先落盘就会拿旧配置去测，测通了也不是用户眼前这一套。
   */
  async function handleTest(): Promise<void> {
    setMessage(null)
    setError(null)
    const problem = checkBaseUrl(fields.current.baseUrl, fields.current.model, true)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    try {
      await flush()
      const result = await testConnection()
      if (alive.current) setMessage(result)
    } catch (e) {
      reportFailure(e)
    } finally {
      if (alive.current) setBusy(false)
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
          onChange={(e) => onBaseUrlChange(e.target.value)}
          onBlur={onBlur}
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
          onChange={(e) => onModelChange(e.target.value)}
          onBlur={onBlur}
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
          onChange={(e) => onKeyChange(e.target.value)}
          onBlur={onBlur}
        />
        {/* 钥匙串里的密钥永远读不回来，界面只给「有没有配」的状态，不显示 key 本身 */}
        {keyStored && <p className="field-note">密钥已配置，保存在系统钥匙串</p>}
        <p className="field-note">填写即自动保存，测试连接通过即可使用</p>

        <button className="primary-button" onClick={handleTest} disabled={busy}>
          {busy ? '测试中……' : '测试连接'}
        </button>

        {message && <p className="field-note">{message}</p>}
        {error && <p className="field-error">{error}</p>}
      </main>
    </div>
  )
}
