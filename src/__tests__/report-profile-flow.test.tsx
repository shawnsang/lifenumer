import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Report } from '../ui/pages/Report'
import type { ChatRequestPayload } from '../llm/types'
import type { StreamCallbacks } from '../llm/client'

const streamChat = vi.hoisted(() =>
  vi.fn<(...args: [ChatRequestPayload, StreamCallbacks]) => Promise<void>>(async () => {}),
)

vi.mock('../llm/client', async () => {
  const actual = await vi.importActual<typeof import('../llm/client')>('../llm/client')
  return {
    ...actual,
    hasApiKey: vi.fn(async () => true),
    streamChat: (...args: [ChatRequestPayload, StreamCallbacks]) => streamChat(...args),
  }
})

describe('报告页画像流程', () => {
  it('配置了 key 时发起一次生成请求', async () => {
    render(
      <Report
        birth={{ year: 1990, month: 5, day: 15, gender: '男' }}
        onBack={() => {}}
        onOpenSettings={() => {}}
      />,
    )
    await waitFor(() => {
      expect(streamChat).toHaveBeenCalledTimes(1)
    })
    const [request] = streamChat.mock.calls[0]
    expect(request.messages[0].role).toBe('system')
    expect(request.messages[1].content).toContain('【基本事实】')
  })
})
