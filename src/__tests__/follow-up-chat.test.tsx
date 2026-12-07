import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { FollowUpChat } from '../ui/panels/FollowUpChat'
import { streamChat } from '../llm/client'

vi.mock('../llm/client', () => ({
  streamChat: vi.fn(),
  newRequestId: () => 'req-1',
}))

const mocked = vi.mocked(streamChat)

describe('追问对话', () => {
  it('不用点任何按钮，输入框与发送按钮直接就在页面上', () => {
    render(<FollowUpChat contextText="【基本事实】……" profileText="画像" />)
    expect(screen.getByLabelText('追问问题')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
    // 没有唤出面板的入口
    expect(screen.queryByRole('button', { name: '继续追问' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '收起' })).not.toBeInTheDocument()
    // 还没问过时对话区是空的，不占位置
    expect(screen.queryByText('正在回答……')).not.toBeInTheDocument()
  })

  it('按回车直接发送，问题与回答都留在页面上', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(<FollowUpChat contextText="【基本事实】……" profileText="画像" />)
    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '我适合做什么？' } })
    fireEvent.keyDown(screen.getByLabelText('追问问题'), { key: 'Enter' })
    await waitFor(() => {
      expect(mocked).toHaveBeenCalled()
    })
    expect(await screen.findByText('答：可以')).toBeInTheDocument()
    expect(screen.getByText('我适合做什么？')).toBeInTheDocument()
    // 发送后输入框清空
    expect(screen.getByLabelText('追问问题')).toHaveValue('')
  })

  it('提问后把问题、上下文与画像一起发给模型', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpChat contextText="【基本事实】……" profileText="画像正文" />,
    )
    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '我适合做什么？' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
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
        <FollowUpChat contextText="【基本事实】……" profileText="画像正文" />
      </StrictMode>,
    )

    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '问题一' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => {
      expect(screen.getAllByText('相同回答')).toHaveLength(1)
    })

    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '问题二' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalledTimes(2)
    })

    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '问题三' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalledTimes(3)
    })

    const messages = mocked.mock.calls[2][0].messages
    expect(messages.filter((message) => message.role === 'assistant')).toEqual([
      { role: 'assistant', content: '相同回答' },
      { role: 'assistant', content: '相同回答' },
    ])
  })

  it('七轮成功后连续两次失败，下一请求只带七轮完整历史和当次问题', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      const requestIndex = mocked.mock.calls.length
      if (requestIndex <= 7) {
        callbacks.onChunk(`成功答复${requestIndex}`)
        callbacks.onDone()
      } else if (requestIndex <= 9) {
        callbacks.onError(`失败${requestIndex - 7}`)
      } else {
        callbacks.onChunk('最终答复')
        callbacks.onDone()
      }
    })
    render(
      <FollowUpChat contextText="【基本事实】……" profileText="画像正文" />,
    )

    for (let round = 1; round <= 7; round += 1) {
      fireEvent.change(screen.getByLabelText('追问问题'), {
        target: { value: `成功问题${round}` },
      })
      fireEvent.click(screen.getByRole('button', { name: '发送' }))
      await waitFor(() => {
        expect(screen.getByText(`成功答复${round}`)).toBeInTheDocument()
      })
    }

    for (let failure = 1; failure <= 2; failure += 1) {
      fireEvent.change(screen.getByLabelText('追问问题'), {
        target: { value: `失败问题${failure}` },
      })
      fireEvent.click(screen.getByRole('button', { name: '发送' }))
      await waitFor(() => {
        expect(screen.getByText(`回答失败：失败${failure}`)).toBeInTheDocument()
      })
    }

    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '当次问题' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalledTimes(10)
    })

    const payload = mocked.mock.calls[9][0].messages
    const historyAndCurrent = payload.slice(3)
    const currentQuestion = historyAndCurrent[historyAndCurrent.length - 1]
    const history = historyAndCurrent.slice(0, -1)

    expect(currentQuestion).toEqual({ role: 'user', content: '当次问题' })
    expect(history).toHaveLength(14)
    expect(history).toHaveLength(Math.floor(history.length / 2) * 2)
    for (let index = 0; index < history.length; index += 2) {
      expect(history[index].role).toBe('user')
      expect(history[index + 1].role).toBe('assistant')
    }
    expect(history.filter((message) => message.role === 'assistant')).toHaveLength(7)
    expect(historyAndCurrent).toHaveLength(15)
  })

  it('模型回答后显示在页面上', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpChat contextText="【基本事实】……" profileText="画像" />,
    )
    fireEvent.change(screen.getByLabelText('追问问题'), { target: { value: '问题一' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => {
      expect(screen.getByText('答：可以')).toBeInTheDocument()
    })
  })
})
