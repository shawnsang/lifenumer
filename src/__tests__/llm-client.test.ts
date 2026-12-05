import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSettings, hasApiKey, saveSettings, streamChat } from '../llm/client'

const invoke = vi.fn()
const listen = vi.fn()

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invoke(...args),
}))
vi.mock('@tauri-apps/api/event', () => ({
  listen: (...args: unknown[]) => listen(...args),
}))

/** 事件处理器的载荷结构：只关心 requestId 与各事件自己的字段 */
type EventPayload = Record<string, unknown>

/**
 * 记录每个事件的处理器，并让 unlisten 把该处理器摘掉，
 * 这样「解绑之后事件不再送达」才是可断言的真实行为。
 */
function mockListeners(): Record<string, (event: { payload: EventPayload }) => void> {
  const handlers: Record<string, (event: { payload: EventPayload }) => void> = {}
  listen.mockImplementation(
    (event: string, handler: (e: { payload: EventPayload }) => void) => {
      handlers[event] = handler
      return Promise.resolve(() => {
        delete handlers[event]
      })
    },
  )
  return handlers
}

describe('llm client', () => {
  beforeEach(() => {
    invoke.mockReset()
    listen.mockReset()
    listen.mockResolvedValue(() => {})
    // 让 isTauri() 判定为真
    ;(globalThis as { window?: unknown }).window = globalThis
    Object.defineProperty(globalThis, '__TAURI_INTERNALS__', {
      value: {},
      configurable: true,
    })
  })

  it('get_settings 走 invoke 并返回配置', async () => {
    invoke.mockResolvedValue({ baseUrl: 'https://a/v1', model: 'm', theme: 'xuanzhi' })
    await expect(getSettings()).resolves.toEqual({
      baseUrl: 'https://a/v1',
      model: 'm',
      theme: 'xuanzhi',
    })
    expect(invoke).toHaveBeenCalledWith('get_settings')
  })

  it('save_settings 传 settings 字段', async () => {
    invoke.mockResolvedValue(null)
    await saveSettings({ baseUrl: 'https://a/v1', model: 'm', theme: 'xuanjin' })
    expect(invoke).toHaveBeenCalledWith('save_settings', {
      settings: { baseUrl: 'https://a/v1', model: 'm', theme: 'xuanjin' },
    })
  })

  it('has_api_key 返回布尔', async () => {
    invoke.mockResolvedValue(true)
    await expect(hasApiKey()).resolves.toBe(true)
  })

  it('streamChat 先注册监听再调用命令，并按 requestId 过滤事件', async () => {
    const handlers: Record<string, (e: { payload: unknown }) => void> = {}
    listen.mockImplementation((event: string, handler: (e: { payload: unknown }) => void) => {
      handlers[event] = handler
      return Promise.resolve(() => {})
    })
    invoke.mockImplementation((cmd: string) => {
      if (cmd === 'chat_stream') {
        handlers['llm://chunk']({ payload: { requestId: 'r1', text: '甲' } })
        handlers['llm://chunk']({ payload: { requestId: 'other', text: '忽略' } })
        handlers['llm://done']({ payload: { requestId: 'r1' } })
        return Promise.resolve('r1')
      }
      return Promise.resolve(null)
    })

    const chunks: string[] = []
    let done = false
    await streamChat(
      { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
      {
        onChunk: (t) => chunks.push(t),
        onDone: () => {
          done = true
        },
        onError: () => {},
      },
    )
    expect(chunks).toEqual(['甲'])
    expect(done).toBe(true)
    expect(invoke).toHaveBeenCalledWith('chat_stream', {
      request: { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
    })
  })

  it('命令失败时走 onError', async () => {
    invoke.mockRejectedValue('接口地址必须以 https:// 开头')
    const errors: string[] = []
    await streamChat(
      { requestId: 'r2', messages: [], model: 'm' },
      { onChunk: () => {}, onDone: () => {}, onError: (m) => errors.push(m) },
    )
    expect(errors[0]).toContain('https')
  })

  // 真实时序：Rust 侧 chat_stream 立刻返回 requestId，事件在命令返回之后才陆续推来。
  // 若在 finally 里立刻解除监听，这些事件将无人接收，界面会永远停在「生成中」。
  it('命令返回后才到达的 chunk 不会被丢弃', async () => {
    const handlers = mockListeners()
    invoke.mockResolvedValue('r1')

    const chunks: string[] = []
    let done = false
    await streamChat(
      { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
      {
        onChunk: (t) => chunks.push(t),
        onDone: () => {
          done = true
        },
        onError: () => {},
      },
    )

    // 命令已返回，Rust 后台此刻才推来内容
    handlers['llm://chunk']?.({ payload: { requestId: 'r1', text: '甲' } })
    handlers['llm://chunk']?.({ payload: { requestId: 'r1', text: '乙' } })
    handlers['llm://done']?.({ payload: { requestId: 'r1' } })

    expect(chunks).toEqual(['甲', '乙'])
    expect(done).toBe(true)
  })

  it('done 之后监听器已解除，不会重复回调', async () => {
    const handlers = mockListeners()
    invoke.mockResolvedValue('r1')

    const chunks: string[] = []
    let done = false
    await streamChat(
      { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
      {
        onChunk: (t) => chunks.push(t),
        onDone: () => {
          done = true
        },
        onError: () => {},
      },
    )

    // done 之前监听仍然有效
    handlers['llm://chunk']?.({ payload: { requestId: 'r1', text: '甲' } })
    handlers['llm://done']?.({ payload: { requestId: 'r1' } })
    expect(chunks).toEqual(['甲'])
    expect(done).toBe(true)

    // done 之后才到的迟到 chunk 不应再被接收
    handlers['llm://chunk']?.({ payload: { requestId: 'r1', text: '迟到' } })
    expect(chunks).toEqual(['甲'])
  })
})
