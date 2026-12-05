import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Report } from '../ui/pages/Report'
import { getHexagramByCombined } from '../core/hexagrams'
import { getXiang } from '../core/xiang'
import { relationOf } from '../core/wuxing'
import { buildLocalProfile } from '../core/local-profile'
import type { AppSettings, ChatRequestPayload } from '../llm/types'
import type { StreamCallbacks } from '../llm/client'

const streamChat = vi.hoisted(() =>
  vi.fn<(...args: [ChatRequestPayload, StreamCallbacks]) => Promise<void>>(async () => {}),
)
const hasApiKey = vi.hoisted(() => vi.fn<() => Promise<boolean>>(async () => false))
const getSettings = vi.hoisted(() =>
  vi.fn<() => Promise<AppSettings>>(async () => ({ baseUrl: '', model: '', theme: 'xuanzhi' })),
)

vi.mock('../ui/components/YaoBuildAnimation', async () => {
  const React = await vi.importActual<typeof import('react')>('react')
  return {
    YaoBuildAnimation: ({ onDone }: { onDone: () => void }) => {
      React.useEffect(() => onDone(), [])
      return null
    },
  }
})

vi.mock('../llm/client', async () => {
  const actual = await vi.importActual<typeof import('../llm/client')>('../llm/client')
  return {
    ...actual,
    getSettings: (...args: []) => getSettings(...args),
    hasApiKey: (...args: []) => hasApiKey(...args),
    streamChat: (...args: [ChatRequestPayload, StreamCallbacks]) => streamChat(...args),
  }
})

const COMPLETE_SETTINGS: AppSettings = {
  baseUrl: 'https://example.test/v1',
  model: 'test-model',
  theme: 'xuanzhi',
}
const BIRTH = { year: 1990, month: 5, day: 15, gender: '男' as const }
const noop = () => {}

function renderReport() {
  return render(<Report birth={BIRTH} onBack={noop} onOpenSettings={noop} />)
}

beforeEach(() => {
  streamChat.mockReset()
  streamChat.mockResolvedValue(undefined)
  hasApiKey.mockReset()
  hasApiKey.mockResolvedValue(true)
  getSettings.mockReset()
  getSettings.mockResolvedValue(COMPLETE_SETTINGS)
})

describe('报告页画像流程', () => {
  it('完整配置时发起一次模型生成请求', async () => {
    renderReport()
    await waitFor(() => expect(streamChat).toHaveBeenCalledTimes(1))
    const [request] = streamChat.mock.calls[0]
    expect(request.messages[0].role).toBe('system')
    expect(request.messages[1].content).toContain('【基本事实】')
  })

  it.each([
    ['缺少 key', false, COMPLETE_SETTINGS],
    ['接口地址为空', true, { ...COMPLETE_SETTINGS, baseUrl: '' }],
    ['接口地址仅空白', true, { ...COMPLETE_SETTINGS, baseUrl: '  \n ' }],
    ['模型名为空', true, { ...COMPLETE_SETTINGS, model: '' }],
    ['模型名仅空白', true, { ...COMPLETE_SETTINGS, model: ' \t ' }],
  ])('%s 时直接显示本地画像且不启动模型', async (_label, hasKey, settings) => {
    hasApiKey.mockResolvedValue(hasKey)
    getSettings.mockResolvedValue(settings)
    renderReport()
    expect(await screen.findByText(/面对复杂情形时/)).toBeInTheDocument()
    expect(streamChat).not.toHaveBeenCalled()
  })

  it.each([
    ['key 查询拒绝', () => hasApiKey.mockRejectedValue(new Error('key lookup failed'))],
    ['设置查询拒绝', () => getSettings.mockRejectedValue(new Error('settings lookup failed'))],
  ])('%s 时回退本地画像且不启动模型', async (_label, rejectLookup) => {
    rejectLookup()
    renderReport()
    expect(await screen.findByText(/面对复杂情形时/)).toBeInTheDocument()
    expect(streamChat).not.toHaveBeenCalled()
  })

  it('配置检查未完成时显示中性状态，不提前显示本地画像或缺配置提示', async () => {
    let resolveKey!: (value: boolean) => void
    let resolveSettings!: (value: AppSettings) => void
    hasApiKey.mockReturnValue(new Promise((resolve) => (resolveKey = resolve)))
    getSettings.mockReturnValue(new Promise((resolve) => (resolveSettings = resolve)))
    renderReport()
    expect(screen.getByText('正在检查模型配置……')).toBeInTheDocument()
    expect(screen.queryByText(/每个人都有不同的性格节奏/)).toBeNull()
    expect(screen.queryByText(/缺少配置/)).toBeNull()
    expect(streamChat).not.toHaveBeenCalled()
    await act(async () => {
      resolveKey(false)
      resolveSettings(COMPLETE_SETTINGS)
    })
    expect(await screen.findByText(/面对复杂情形时/)).toBeInTheDocument()
  })

  it('模型成功输出后优先显示模型画像而非本地画像', async () => {
    streamChat.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('## 核心性格\n\n模型生成的画像。')
      callbacks.onDone()
    })
    renderReport()
    expect(await screen.findByText('模型生成的画像。')).toBeInTheDocument()
    expect(screen.queryByText(/面对复杂情形时/)).toBeNull()
  })

  it('流在没有 chunk 前失败时显示本地画像、错误和重试入口', async () => {
    streamChat.mockImplementation(async (_request, callbacks) => callbacks.onError('网络中断'))
    renderReport()
    expect(await screen.findByText(/面对复杂情形时/)).toBeInTheDocument()
    expect(screen.getByText('网络中断')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新生成' })).toBeInTheDocument()
  })

  it('已有部分模型文本后失败时保留部分文本，不以本地文案替换', async () => {
    streamChat.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('模型已生成的部分')
      callbacks.onError('连接中断')
    })
    renderReport()
    expect(await screen.findByText('模型已生成的部分')).toBeInTheDocument()
    expect(screen.getByText('连接中断')).toBeInTheDocument()
    expect(screen.queryByText(/面对复杂情形时/)).toBeNull()
  })

  it('空响应成功时显示本地画像', async () => {
    streamChat.mockImplementation(async (_request, callbacks) => callbacks.onDone())
    renderReport()
    expect(await screen.findByText(/面对复杂情形时/)).toBeInTheDocument()
    expect(screen.queryByText(/正在写/)).toBeNull()
  })

  it('失败后点击重试会再次发起模型请求', async () => {
    streamChat.mockImplementation(async (_request, callbacks) => callbacks.onError('第一次失败'))
    renderReport()
    expect(await screen.findByText('第一次失败')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '重新生成' }))
    await waitFor(() => expect(streamChat).toHaveBeenCalledTimes(2))
  })

  it('本地画像显示时追问请求携带完全相同的画像文本', async () => {
    hasApiKey.mockResolvedValue(false)
    renderReport()
    const localText = await screen.findByText(/面对复杂情形时/)
    const profile = localText.closest('.profile')
    expect(profile).toBeInTheDocument()
    const innateXiang = getXiang(6)
    const acquiredXiang = getXiang(3)
    const exactLocalMarkdown = buildLocalProfile({
      innateXiang,
      acquiredXiang,
      hexagram: getHexagramByCombined('63'),
      relation: relationOf(innateXiang.element.value, acquiredXiang.element.value),
    })

    fireEvent.click(screen.getByRole('button', { name: '继续追问' }))
    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '如何安排兴趣？' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => expect(streamChat).toHaveBeenCalledTimes(1))
    const profileMessage = streamChat.mock.calls[0][0].messages.find((message) =>
      message.content.includes('## 性格倾向'),
    )
    expect(profileMessage?.content).toContain(exactLocalMarkdown)
  })
})
