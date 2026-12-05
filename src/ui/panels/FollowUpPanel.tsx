import { useEffect, useRef, useState } from 'react'
import { buildFollowUpMessages, trimHistory } from '../../llm/prompts'
import type { ChatMessage } from '../../llm/types'
import { useChatStream } from '../hooks/useChatStream'

interface Props {
  open: boolean
  onClose(): void
  /** 送模型的取象与卦象上下文 */
  contextText: string
  /** 已经生成的画像正文 */
  profileText: string
}

/** 从报告页底部滑出的追问面板 */
export function FollowUpPanel({ open, onClose, contextText, profileText }: Props) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const { text, status, error, completedRequests, start } = useChatStream()
  const answeredRequestIdRef = useRef(0)

  // 回答完成后写回消息列表，按完成请求序号去重以兼容 StrictMode effect 重放。
  useEffect(() => {
    if (
      status === 'done' &&
      text &&
      completedRequests > answeredRequestIdRef.current
    ) {
      answeredRequestIdRef.current = completedRequests
      setMessages((prev) => [...prev, { role: 'assistant', content: text }])
    }
  }, [completedRequests, status, text])

  if (!open) return null

  function ask() {
    const q = question.trim()
    if (!q || status === 'streaming') return
    const payload = buildFollowUpMessages({
      contextText,
      profileText,
      history: trimHistory(messages),
      question: q,
    })
    setMessages((prev) => [...prev, { role: 'user', content: q }])
    setQuestion('')
    start(payload)
  }

  return (
    <div className="followup" role="dialog" aria-label="追问">
      <div className="followup-head">
        <span className="followup-title">继续追问</span>
        <button className="topbar-link" onClick={onClose}>
          收起
        </button>
      </div>

      <div className="followup-log">
        {messages.map((message, index) => (
          <p className={message.role === 'user' ? 'followup-q' : 'followup-a'} key={index}>
            {message.content}
          </p>
        ))}
        {status === 'streaming' && text && <p className="followup-a">{text}</p>}
        {status === 'streaming' && !text && <p className="followup-status">正在回答……</p>}
        {status === 'error' && <p className="followup-status">回答失败：{error}</p>}
      </div>

      <div className="followup-input">
        <input
          className="field-input"
          type="text"
          aria-label="追问输入"
          placeholder="继续追问这个卦象"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') ask()
          }}
        />
        <button className="primary-button followup-send" onClick={ask}>
          提问
        </button>
      </div>
    </div>
  )
}
