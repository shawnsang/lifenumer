import '@testing-library/jest-dom/vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Settings } from '../ui/pages/Settings'
import {
  clearApiKey,
  getSettings,
  hasApiKey,
  saveSettings,
  setApiKey,
  testConnection,
  updateSettings,
} from '../llm/client'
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

const mockedGet = vi.mocked(getSettings)
const mockedSave = vi.mocked(saveSettings)
const mockedUpdate = vi.mocked(updateSettings)
const mockedSetKey = vi.mocked(setApiKey)
const mockedClearKey = vi.mocked(clearApiKey)
const mockedHasKey = vi.mocked(hasApiKey)
const mockedTest = vi.mocked(testConnection)

/**
 * 组件测试里用替身实现 updateSettings：语义与真实实现一致
 * （读出现值 → 只改 patch 里的字段 → 写回）。
 */
function stubUpdateSettings() {
  mockedUpdate.mockImplementation(async (patch) => {
    const current = await mockedGet()
    await mockedSave({ ...current, ...patch })
  })
}

function renderSettings() {
  return render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
}

/** 手工控制 resolve 时机的 promise，用来制造「组件已卸载才返回」的时序 */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

describe('设置页模型配置', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedSetKey.mockResolvedValue(undefined)
    mockedClearKey.mockResolvedValue(undefined)
    mockedTest.mockResolvedValue('连接正常')
    mockedHasKey.mockResolvedValue(false)
  })

  it('加载已有接口地址与模型名', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      theme: 'xuanzhi',
    })
    renderSettings()
    await waitFor(() => {
      expect(screen.getByLabelText('接口地址')).toHaveValue('https://api.deepseek.com/v1')
    })
    expect(screen.getByLabelText('模型名')).toHaveValue('deepseek-chat')
  })

  it('保存时把接口地址与模型名写回配置', async () => {
    renderSettings()
    const baseUrlInput = screen.getByLabelText('接口地址')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    fireEvent.change(baseUrlInput, { target: { value: 'https://a.example/v1' } })
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(mockedSave).toHaveBeenCalledWith({
        baseUrl: 'https://a.example/v1',
        model: 'm1',
        theme: 'xuanzhi',
      })
    })
    // 保存必须走 updateSettings 的读改写路径
    expect(mockedUpdate).toHaveBeenCalledWith({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
  })

  it('保存 API key 时调用 set_api_key 并给出提示', async () => {
    renderSettings()
    const keyInput = screen.getByLabelText('API key')
    await waitFor(() => expect(keyInput).toBeEnabled())
    fireEvent.change(keyInput, { target: { value: 'sk-test' } })
    fireEvent.click(screen.getByRole('button', { name: '保存密钥' }))
    await waitFor(() => expect(mockedSetKey).toHaveBeenCalledWith('sk-test'))
    expect(await screen.findByText('密钥已保存到系统钥匙串')).toBeInTheDocument()
    // 存好后输入框必须清空，密钥不留在界面上
    expect(keyInput).toHaveValue('')
  })

  it('测试连接成功时显示结果', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接正常')).toBeInTheDocument()
  })

  it('测试连接失败时显示中文错误', async () => {
    mockedTest.mockRejectedValue('API key 无效或没有访问权限，请到设置里检查')
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/API key 无效/)).toBeInTheDocument()
  })
})

describe('设置页保存前置校验', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedHasKey.mockResolvedValue(false)
  })

  it('接口地址为空时不调用 saveSettings，并给出中文提示', async () => {
    renderSettings()
    const baseUrlInput = screen.getByLabelText('接口地址')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(screen.getByText(/接口地址不能为空/)).toBeInTheDocument()
    })
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('接口地址不以 https:// 开头时不调用 saveSettings，并给出中文提示', async () => {
    renderSettings()
    const baseUrlInput = screen.getByLabelText('接口地址')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    fireEvent.change(baseUrlInput, { target: { value: 'http://a.example' } })
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(screen.getByText(/https:\/\//)).toBeInTheDocument()
    })
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('选「自定义」预置后接口地址仍为空，保存被拦下并提示', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('服务商预设'), { target: { value: 'custom' } })
    expect(screen.getByLabelText('接口地址')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(screen.getByText(/接口地址不能为空/)).toBeInTheDocument()
    })
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('校验失败时不清空用户已填的接口地址与模型名', async () => {
    renderSettings()
    const baseUrlInput = screen.getByLabelText('接口地址')
    const modelInput = screen.getByLabelText('模型名')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    fireEvent.change(baseUrlInput, { target: { value: 'http://a.example' } })
    fireEvent.change(modelInput, { target: { value: 'm1' } })
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(screen.getByText(/https:\/\//)).toBeInTheDocument()
    })
    expect(baseUrlInput).toHaveValue('http://a.example')
    expect(modelInput).toHaveValue('m1')
  })

  it('保存成功后清掉上一次的错误提示', async () => {
    // 地址一开始就合法：保存时不碰任何输入框，
    // 错误只能由 handleSave 内部的清理消掉（否则输入框的 onChange 会代劳，钉不住这一点）
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    mockedTest.mockRejectedValue('连接失败，请检查接口地址与密钥')
    renderSettings()
    const baseUrlInput = screen.getByLabelText('接口地址')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    // 先用「测试连接」制造一次错误
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接失败，请检查接口地址与密钥')).toBeInTheDocument()
    // 不修改输入，直接再点保存
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    expect(await screen.findByText('配置已保存')).toBeInTheDocument()
    expect(screen.queryByText('连接失败，请检查接口地址与密钥')).not.toBeInTheDocument()
  })
})

describe('设置页密钥状态', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedSetKey.mockResolvedValue(undefined)
    mockedClearKey.mockResolvedValue(undefined)
    mockedTest.mockResolvedValue('连接正常')
  })

  it('钥匙串里已有密钥时只显示「已配置」状态，不回显密钥本身', async () => {
    mockedHasKey.mockResolvedValue(true)
    renderSettings()
    expect(await screen.findByText(/密钥已配置/)).toBeInTheDocument()
    // 界面只显示状态，key 的值永远不读回来
    expect(screen.getByLabelText('API key')).toHaveValue('')
  })

  it('清除密钥后状态变为未配置并给出提示', async () => {
    mockedHasKey.mockResolvedValue(true)
    renderSettings()
    expect(await screen.findByText(/密钥已配置/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '清除密钥' }))
    await waitFor(() => expect(mockedClearKey).toHaveBeenCalled())
    expect(await screen.findByText('密钥已清除')).toBeInTheDocument()
    expect(screen.queryByText(/密钥已配置/)).not.toBeInTheDocument()
  })
})

describe('设置页主题列表', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedHasKey.mockResolvedValue(false)
  })

  it('三个主题排成同一个列表，当前行标出选中态', async () => {
    const { container } = render(
      <Settings theme="xuanjin" onThemeChange={() => {}} onBack={() => {}} />,
    )
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    const rows = container.querySelectorAll('.theme-list .theme-row')
    expect(rows).toHaveLength(3)
    expect(rows[1].classList.contains('active')).toBe(true)
    expect(rows[0].classList.contains('active')).toBe(false)
  })

  it('点击列表里的某一项，回调对应的主题 id', async () => {
    const onThemeChange = vi.fn()
    render(<Settings theme="xuanzhi" onThemeChange={onThemeChange} onBack={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /青瓷淡彩/ }))
    expect(onThemeChange).toHaveBeenCalledWith('qingci')
  })
})

describe('设置页错误处理', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedHasKey.mockResolvedValue(false)
  })

  it('测试连接抛出 Error 对象时显示错误消息', async () => {
    mockedTest.mockRejectedValue(new Error('接口地址必须以 https:// 开头'))
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/接口地址必须以/)).toBeInTheDocument()
  })

  it('保存密钥失败时错误文案不回显密钥本身', async () => {
    const secret = 'sk-SECRET-abc123XYZ'
    mockedSetKey.mockRejectedValue('写入系统钥匙串失败，请检查权限')
    renderSettings()
    const keyInput = screen.getByLabelText('API key')
    await waitFor(() => expect(keyInput).toBeEnabled())
    fireEvent.change(keyInput, { target: { value: secret } })
    fireEvent.click(screen.getByRole('button', { name: '保存密钥' }))
    const errorText = await screen.findByText('写入系统钥匙串失败，请检查权限')
    // 失败文案只说原因，不把用户刚填的密钥带出来
    expect(errorText).not.toHaveTextContent(secret)
  })

  it('组件卸载后才 resolve 的配置不会触发状态更新', async () => {
    const get = deferred<AppSettings>()
    const key = deferred<boolean>()
    mockedGet.mockReturnValue(get.promise)
    mockedHasKey.mockReturnValue(key.promise)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const { unmount } = renderSettings()
      unmount()
      await act(async () => {
        get.resolve({ baseUrl: 'https://a.example/v1', model: 'm', theme: 'xuanzhi' })
        key.resolve(true)
        await Promise.resolve()
      })
      const complaints = [...errorSpy.mock.calls, ...warnSpy.mock.calls].map((c) => c.join(' ')).join('\n')
      expect(complaints).not.toMatch(/unmount|state update|not wrapped in act/i)
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
