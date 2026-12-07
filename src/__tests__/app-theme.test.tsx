import '@testing-library/jest-dom/vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { getSettings, saveSettings, updateSettings } from '../llm/client'
import { DEFAULT_THEME } from '../ui/theme/themes'
import type { AppSettings } from '../llm/types'

vi.mock('../llm/client', () => ({
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  updateSettings: vi.fn(),
  setApiKey: vi.fn(),
  clearApiKey: vi.fn(),
  hasApiKey: vi.fn(),
  testConnection: vi.fn(),
  streamChat: vi.fn(),
  newRequestId: vi.fn(() => 'req-test'),
  isTauri: () => true,
}))

/**
 * 主题清单换成含第 4 个主题的假模块：
 * 白名单必须读 THEMES 本身，不能硬编码三个 id。
 */
vi.mock('../ui/theme/themes', () => ({
  DEFAULT_THEME: 'xuanzhi',
  THEMES: [
    { id: 'xuanzhi', name: '宣纸墨色', description: '米白宣纸底、墨黑字、朱砂点睛' },
    { id: 'xuanjin', name: '玄黑夜金', description: '近黑底、暗金线、朱红点缀' },
    { id: 'qingci', name: '青瓷淡彩', description: '青灰白底、深青主色' },
    { id: 'newtheme', name: '新增主题', description: '测试用第四主题' },
  ],
}))

const mockedGet = vi.mocked(getSettings)
const mockedSave = vi.mocked(saveSettings)
const mockedUpdate = vi.mocked(updateSettings)

/** 手工控制 resolve 时机，用来确定性地观察「配置到达后」的主题状态 */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** 当前生效的主题（App 把它写到根元素的 data-theme 上） */
function currentTheme(): string | undefined {
  return document.documentElement.dataset.theme
}

/** 替身 updateSettings：语义与真实实现一致（读出现值 → 只改 patch 里的字段 → 写回） */
function stubUpdateSettings() {
  mockedUpdate.mockImplementation(async (patch) => {
    const current = await mockedGet()
    await mockedSave({ ...current, ...patch })
  })
}

describe('App 主题持久化', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedSave.mockResolvedValue(undefined)
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: DEFAULT_THEME })
    stubUpdateSettings()
  })

  it('启动时按配置存储里的主题恢复', async () => {
    const get = deferred<AppSettings>()
    mockedGet.mockReturnValue(get.promise)
    render(<App />)
    await act(async () => {
      get.resolve({ baseUrl: '', model: '', theme: 'xuanjin' })
      await Promise.resolve()
    })
    expect(currentTheme()).toBe('xuanjin')
  })

  it('配置里的主题不是已知主题时静默回落到默认主题', async () => {
    const get = deferred<AppSettings>()
    mockedGet.mockReturnValue(get.promise)
    render(<App />)
    await act(async () => {
      get.resolve({ baseUrl: '', model: '', theme: 'not-a-theme' })
      await Promise.resolve()
    })
    expect(currentTheme()).toBe(DEFAULT_THEME)
    expect(currentTheme()).not.toBe('not-a-theme')
  })

  it('白名单读的是 THEMES 清单本身，不是硬编码的三个 id', async () => {
    // 'newtheme' 只存在于被替换掉的 THEMES 里，硬编码三个 id 的实现认不出它
    const get = deferred<AppSettings>()
    mockedGet.mockReturnValue(get.promise)
    render(<App />)
    await act(async () => {
      get.resolve({ baseUrl: '', model: '', theme: 'newtheme' })
      await Promise.resolve()
    })
    expect(currentTheme()).toBe('newtheme')
  })

  it('读配置失败时保留默认主题，不报错', async () => {
    mockedGet.mockRejectedValue(new Error('读取配置失败'))
    render(<App />)
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    await act(async () => {
      await Promise.resolve()
    })
    expect(currentTheme()).toBe(DEFAULT_THEME)
  })

  it('切主题时读改写，不覆盖已填的接口地址与模型名', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      theme: 'xuanzhi',
    })
    render(<App />)
    // 先等启动时的配置读取落地，再切主题
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    await act(async () => {
      await Promise.resolve()
    })
    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    fireEvent.change(screen.getByLabelText('主题'), { target: { value: 'xuanjin' } })
    await waitFor(() => {
      expect(mockedSave).toHaveBeenCalledWith({
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        theme: 'xuanjin',
      })
    })
    // 切主题只提交 theme，其余字段保持存储里的现值
    expect(mockedUpdate).toHaveBeenCalledWith({ theme: 'xuanjin' })
    expect(currentTheme()).toBe('xuanjin')
  })

  it('启动配置迟到时不回滚用户刚选择的主题', async () => {
    const get = deferred<AppSettings>()
    mockedGet.mockReturnValue(get.promise)
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    fireEvent.change(screen.getByLabelText('主题'), { target: { value: 'xuanjin' } })
    expect(currentTheme()).toBe('xuanjin')

    await act(async () => {
      get.resolve({ baseUrl: '', model: '', theme: 'xuanzhi' })
      await Promise.resolve()
    })

    expect(currentTheme()).toBe('xuanjin')
  })
})
