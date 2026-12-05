import { useCallback, useRef, useState } from 'react'
import { newRequestId, streamChat } from '../../llm/client'
import type { ChatMessage } from '../../llm/types'

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'error'

export interface UseChatStream {
  text: string
  status: StreamStatus
  error: string | null
  completedRequests: number
  start(messages: ChatMessage[]): void
  reset(): void
}

/**
 * 一次流式请求的状态机。
 *
 * 用自增的序号屏蔽过期回调：重新生成时旧请求的迟到 chunk 不会污染新文本。
 */
export function useChatStream(): UseChatStream {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<StreamStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [completedRequests, setCompletedRequests] = useState(0)
  const generation = useRef(0)

  const start = useCallback((messages: ChatMessage[]) => {
    generation.current += 1
    const current = generation.current
    setText('')
    setError(null)
    setStatus('streaming')
    void streamChat(
      { requestId: newRequestId(), messages, model: '' },
      {
        onChunk: (chunk) => {
          if (generation.current !== current) return
          setText((prev) => prev + chunk)
        },
        onDone: () => {
          if (generation.current !== current) return
          setStatus('done')
          setCompletedRequests((previous) => previous + 1)
        },
        onError: (message) => {
          if (generation.current !== current) return
          setError(message)
          setStatus('error')
        },
      },
    )
  }, [])

  const reset = useCallback(() => {
    generation.current += 1
    setText('')
    setError(null)
    setStatus('idle')
  }, [])

  return { text, status, error, completedRequests, start, reset }
}
