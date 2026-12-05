import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatStream } from '../ui/hooks/useChatStream'
import { streamChat } from '../llm/client'

vi.mock('../llm/client', () => ({
  streamChat: vi.fn(),
  newRequestId: () => 'req-1',
}))

const mocked = vi.mocked(streamChat)

describe('useChatStream', () => {
  beforeEach(() => {
    mocked.mockReset()
  })

  it('初始为空闲', () => {
    const { result } = renderHook(() => useChatStream())
    expect(result.current.status).toBe('idle')
    expect(result.current.text).toBe('')
  })

  it('流式过程中累积文本，结束后标记 done', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onChunk('乙')
      callbacks.onDone()
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    expect(result.current.text).toBe('甲乙')
    expect(result.current.status).toBe('done')
  })

  it('出错时保留已出内容并记录错误', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onError('网络中断')
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    expect(result.current.text).toBe('甲')
    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('网络中断')
  })

  it('reset 清空文本与状态', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onDone()
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    act(() => {
      result.current.reset()
    })
    expect(result.current.text).toBe('')
    expect(result.current.status).toBe('idle')
  })
})
