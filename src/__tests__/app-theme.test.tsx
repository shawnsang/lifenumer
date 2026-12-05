import '@testing-library/jest-dom/vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { getSettings, saveSettings } from '../llm/client'
import { DEFAULT_THEME } from '../ui/theme/themes'
import type { AppSettings } from '../llm/types'

vi.mock('../llm/client', () => ({
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  setApiKey: vi.fn(),
  clearApiKey: vi.fn(),
  hasApiKey: vi.fn(),
  testConnection: vi.fn(),
  streamChat: vi.fn(),
  newRequestId: vi.fn(() => 'req-test'),
  isTauri: () => true,
}))

const mockedGet = vi.mocked(getSettings)
const mockedSave = vi.mocked(saveSettings)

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

describe('App 主题持久化', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedSave.mockResolvedValue(undefined)
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: DEFAULT_THEME })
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
    fireEvent.click(screen.getByRole('button', { name: /玄黑夜金/ }))
    await waitFor(() => {
      expect(mockedSave).toHaveBeenCalledWith({
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        theme: 'xuanjin',
      })
    })
    expect(currentTheme()).toBe('xuanjin')
  })
})
