import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { FollowUpPanel } from '../ui/panels/FollowUpPanel'
import { streamChat } from '../llm/client'

vi.mock('../llm/client', () => ({
  streamChat: vi.fn(),
  newRequestId: () => 'req-1',
}))

const mocked = vi.mocked(streamChat)

describe('追问面板', () => {
  it('关闭时不渲染任何内容', () => {
    const { container } = render(
      <FollowUpPanel
        open={false}
        onClose={() => {}}
        contextText="【基本事实】……"
        profileText="## 核心性格\n……"
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('打开时显示输入框与提问按钮', () => {
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像" />,
    )
    expect(screen.getByLabelText('追问输入')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '提问' })).toBeInTheDocument()
  })

  it('提问后把问题、上下文与画像一起发给模型', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像正文" />,
    )
    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '我适合做什么？' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalled()
    })
    const messages = mocked.mock.calls[0][0].messages
    expect(messages[messages.length - 1]).toEqual({ role: 'user', content: '我适合做什么？' })
    expect(messages.some((m) => m.content.includes('【基本事实】'))).toBe(true)
    expect(messages.some((m) => m.content.includes('画像正文'))).toBe(true)
  })

  it('相邻请求回答相同文本时仍各自进入历史，且 StrictMode 不重复追加', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('相同回答')
      callbacks.onDone()
    })
    render(
      <StrictMode>
        <FollowUpPanel
          open
          onClose={() => {}}
          contextText="【基本事实】……"
          profileText="画像正文"
        />
      </StrictMode>,
    )

    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '问题一' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(screen.getAllByText('相同回答')).toHaveLength(1)
    })

    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '问题二' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalledTimes(2)
    })

    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '问题三' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalledTimes(3)
    })

    const messages = mocked.mock.calls[2][0].messages
    expect(messages.filter((message) => message.role === 'assistant')).toEqual([
      { role: 'assistant', content: '相同回答' },
      { role: 'assistant', content: '相同回答' },
    ])
  })

  it('模型回答后显示在面板里', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像" />,
    )
    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '问题一' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(screen.getByText('答：可以')).toBeInTheDocument()
    })
  })
})
