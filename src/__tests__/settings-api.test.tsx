import '@testing-library/jest-dom/vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Settings } from '../ui/pages/Settings'
import { getSettings, hasApiKey, saveSettings, setApiKey, testConnection, updateSettings } from '../llm/client'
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

async function typeInto(label: string, value: string) {
  const input = screen.getByLabelText(label)
  await waitFor(() => expect(input).toBeEnabled())
  fireEvent.change(input, { target: { value } })
  return input
}

describe('设置页模型配置', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedSetKey.mockResolvedValue(undefined)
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

  it('只剩「测试连接」一个按钮，没有保存配置与密钥按钮', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: '测试连接' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '保存配置' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '保存密钥' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '清除密钥' })).not.toBeInTheDocument()
  })

  it('输入框失焦即自动保存接口地址与模型名', async () => {
    renderSettings()
    const baseUrlInput = await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    // 没点任何保存按钮，仅失焦就落盘
    fireEvent.blur(baseUrlInput)
    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledWith({ baseUrl: 'https://a.example/v1', model: 'm1' })
    })
    // 自动保存走读改写，不带主题字段，避免与切主题互相覆盖
    const lastPatch = mockedUpdate.mock.calls[mockedUpdate.mock.calls.length - 1][0]
    expect(lastPatch).not.toHaveProperty('theme')
  })

  it('停止输入一段时间后自动保存，不必失焦', async () => {
    renderSettings()
    await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalled(), { timeout: 2000 })
    expect(mockedUpdate).toHaveBeenCalledWith({ baseUrl: 'https://a.example/v1', model: 'm1' })
  })

  it('输入途中不合法时不落盘，补全后自动保存', async () => {
    renderSettings()
    const baseUrlInput = await typeInto('接口地址', 'http://a.example')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.blur(baseUrlInput)
    await act(async () => {
      await Promise.resolve()
    })
    expect(mockedUpdate).not.toHaveBeenCalled()

    fireEvent.change(baseUrlInput, { target: { value: 'https://a.example' } })
    fireEvent.blur(baseUrlInput)
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalled())
  })

  it('模型名还没填时不落盘，避免存进去半套配置', async () => {
    renderSettings()
    const baseUrlInput = await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.blur(baseUrlInput)
    await act(async () => {
      await Promise.resolve()
    })
    expect(mockedUpdate).not.toHaveBeenCalled()
  })

  it('密钥失焦即写入钥匙串，并清空输入框', async () => {
    renderSettings()
    const keyInput = await typeInto('API key', 'sk-test')
    fireEvent.blur(keyInput)
    await waitFor(() => expect(mockedSetKey).toHaveBeenCalledWith('sk-test'))
    // 存好后输入框必须清空，密钥不留在界面上
    await waitFor(() => expect(keyInput).toHaveValue(''))
    expect(await screen.findByText(/密钥已配置/)).toBeInTheDocument()
  })

  it('选服务商预设后接口地址自动保存', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'deepseek-chat' } })
    fireEvent.change(screen.getByLabelText('服务商预设'), { target: { value: 'deepseek' } })
    fireEvent.blur(screen.getByLabelText('接口地址'))
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalled())
    expect(screen.getByLabelText('接口地址')).toHaveValue('https://api.deepseek.com/v1')
    expect(mockedUpdate).toHaveBeenCalledWith({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
    })
  })

  it('只选服务商预设、模型名还空着时不落盘', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('服务商预设'), { target: { value: 'deepseek' } })
    fireEvent.blur(screen.getByLabelText('接口地址'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByLabelText('接口地址')).toHaveValue('https://api.deepseek.com/v1')
    expect(mockedUpdate).not.toHaveBeenCalled()
  })
})

describe('设置页测试连接', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedSetKey.mockResolvedValue(undefined)
    mockedHasKey.mockResolvedValue(false)
    mockedTest.mockResolvedValue('连接正常')
  })

  it('测试连接成功时显示结果', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接正常')).toBeInTheDocument()
  })

  it('测试失败时显示中文错误', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    mockedTest.mockRejectedValue('API key 无效或没有访问权限，请到设置里检查')
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/API key 无效/)).toBeInTheDocument()
  })

  it('先落盘界面上的输入再测试，用的就是眼前这套配置', async () => {
    renderSettings()
    await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-test' } })
    // 不失焦、不等防抖，直接点测试连接
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    await waitFor(() => expect(mockedTest).toHaveBeenCalled())
    expect(mockedUpdate).toHaveBeenCalledWith({ baseUrl: 'https://a.example/v1', model: 'm1' })
    expect(mockedSetKey).toHaveBeenCalledWith('sk-test')
    // 落盘必须早于发请求
    expect(mockedUpdate.mock.invocationCallOrder[0]).toBeLessThan(
      mockedTest.mock.invocationCallOrder[0],
    )
  })

  it('接口地址为空时不发请求，并给出中文提示', async () => {
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/接口地址不能为空/)).toBeInTheDocument()
    expect(mockedTest).not.toHaveBeenCalled()
  })

  it('接口地址不以 https:// 开头时不发请求，并给出中文提示', async () => {
    renderSettings()
    await typeInto('接口地址', 'http://a.example')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/https:\/\//)).toBeInTheDocument()
    expect(mockedTest).not.toHaveBeenCalled()
  })

  it('模型名为空时不发请求，并给出中文提示', async () => {
    renderSettings()
    await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/模型名不能为空/)).toBeInTheDocument()
    expect(mockedTest).not.toHaveBeenCalled()
  })

  it('校验失败时不清空用户已填的内容', async () => {
    renderSettings()
    const baseUrlInput = await typeInto('接口地址', 'http://a.example')
    const modelInput = screen.getByLabelText('模型名')
    fireEvent.change(modelInput, { target: { value: 'm1' } })
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    await screen.findByText(/https:\/\//)
    expect(baseUrlInput).toHaveValue('http://a.example')
    expect(modelInput).toHaveValue('m1')
  })

  it('测试失败后改对配置再测，错误提示会被清掉', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    mockedTest.mockRejectedValue('连接失败，请检查接口地址与密钥')
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接失败，请检查接口地址与密钥')).toBeInTheDocument()
    mockedTest.mockResolvedValue('连接正常')
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接正常')).toBeInTheDocument()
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
    mockedTest.mockResolvedValue('连接正常')
    mockedHasKey.mockResolvedValue(true)
  })

  it('钥匙串里已有密钥时只显示「已配置」状态，不回显密钥本身', async () => {
    renderSettings()
    expect(await screen.findByText(/密钥已配置/)).toBeInTheDocument()
    // 界面只显示状态，key 的值永远不读回来
    expect(screen.getByLabelText('API key')).toHaveValue('')
  })

  it('填新密钥会覆盖钥匙串里的旧密钥', async () => {
    renderSettings()
    const keyInput = await typeInto('API key', 'sk-new')
    fireEvent.blur(keyInput)
    await waitFor(() => expect(mockedSetKey).toHaveBeenCalledWith('sk-new'))
  })
})

describe('设置页主题下拉', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedHasKey.mockResolvedValue(false)
  })

  it('三个主题收进一个下拉框，当前主题处于选中值', async () => {
    render(<Settings theme="xuanjin" onThemeChange={() => {}} onBack={() => {}} />)
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    const select = screen.getByLabelText('主题') as HTMLSelectElement
    const options = Array.from(select.options)
    expect(options.map((o) => o.textContent)).toEqual(['宣纸墨色', '玄黑夜金', '青瓷淡彩'])
    expect(select.value).toBe('xuanjin')
    // 主题不再占三行，只剩一个下拉
    expect(screen.queryByRole('button', { name: /青瓷淡彩/ })).not.toBeInTheDocument()
  })

  it('下拉下方显示当前主题的说明', async () => {
    render(<Settings theme="xuanjin" onThemeChange={() => {}} onBack={() => {}} />)
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    expect(screen.getByText('近黑底、暗金线、朱红点缀')).toBeInTheDocument()
  })

  it('在下拉里换主题，回调对应的主题 id', async () => {
    const onThemeChange = vi.fn()
    render(<Settings theme="xuanzhi" onThemeChange={onThemeChange} onBack={() => {}} />)
    fireEvent.change(screen.getByLabelText('主题'), { target: { value: 'qingci' } })
    expect(onThemeChange).toHaveBeenCalledWith('qingci')
  })

  it('换主题不会把接口地址与模型名抹掉', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('主题'), { target: { value: 'qingci' } })
    // 设置页自己不再写主题，主题由 App 走读改写；这里只确认没有整份覆盖
    expect(mockedUpdate).not.toHaveBeenCalledWith(
      expect.objectContaining({ baseUrl: '', model: '' }),
    )
  })
})

describe('设置页错误处理', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    stubUpdateSettings()
    mockedHasKey.mockResolvedValue(false)
    mockedTest.mockResolvedValue('连接正常')
  })

  it('测试连接抛出 Error 对象时显示错误消息', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://a.example/v1',
      model: 'm1',
      theme: 'xuanzhi',
    })
    mockedTest.mockRejectedValue(new Error('接口地址必须以 https:// 开头'))
    renderSettings()
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/接口地址必须以/)).toBeInTheDocument()
  })

  it('写钥匙串失败时错误文案不回显密钥本身', async () => {
    const secret = 'sk-SECRET-abc123XYZ'
    mockedSetKey.mockRejectedValue('写入系统钥匙串失败，请检查权限')
    renderSettings()
    const keyInput = await typeInto('API key', secret)
    fireEvent.blur(keyInput)
    const errorText = await screen.findByText('写入系统钥匙串失败，请检查权限')
    // 失败文案只说原因，不把用户刚填的密钥带出来
    expect(errorText).not.toHaveTextContent(secret)
    // 写失败时密钥留在输入框里，用户可以重试
    expect(keyInput).toHaveValue(secret)
  })

  it('离开页面时把还没落盘的输入补写进去', async () => {
    const { unmount } = renderSettings()
    await typeInto('接口地址', 'https://a.example/v1')
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-test' } })
    unmount()
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalled())
    expect(mockedUpdate).toHaveBeenCalledWith({ baseUrl: 'https://a.example/v1', model: 'm1' })
    expect(mockedSetKey).toHaveBeenCalledWith('sk-test')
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
