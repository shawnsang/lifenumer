import { useEffect, useRef, useState } from 'react'
import { buildFollowUpMessages, trimHistory } from '../../llm/prompts'
import type { ChatMessage } from '../../llm/types'
import { useChatStream } from '../hooks/useChatStream'

interface Props {
  /** 送模型的取象与卦象上下文 */
  contextText: string
  /** 已经生成的画像正文 */
  profileText: string
}

/**
 * 报告页底部的追问对话。
 *
 * 直接嵌在页面里：输入问题按回车或点发送，回答就追加在页面上，
 * 不需要先点按钮把面板唤出来。
 */
export function FollowUpChat({ contextText, profileText }: Props) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [history, setHistory] = useState<ChatMessage[]>([])
  const { text, status, error, completedRequests, start } = useChatStream()
  const answeredRequestIdRef = useRef(0)
  const pendingQuestionRef = useRef<string | null>(null)
  const logRef = useRef<HTMLDivElement | null>(null)

  // 只有成功完成的请求才作为 user / assistant 完整轮次进入后续模型上下文。
  useEffect(() => {
    const pendingQuestion = pendingQuestionRef.current
    if (
      status === 'done' &&
      text &&
      pendingQuestion &&
      completedRequests > answeredRequestIdRef.current
    ) {
      answeredRequestIdRef.current = completedRequests
      pendingQuestionRef.current = null
      setMessages((prev) => [...prev, { role: 'assistant', content: text }])
      setHistory((prev) =>
        trimHistory(
          [
            ...prev,
            { role: 'user', content: pendingQuestion },
            { role: 'assistant', content: text },
          ],
          7,
        ),
      )
    }
  }, [completedRequests, status, text])

  // 新回答出现时把对话滚到最新一条，免得长回答要手动往下翻
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages, text, status])

  function ask() {
    const q = question.trim()
    if (!q || status === 'streaming') return
    const payload = buildFollowUpMessages({
      contextText,
      profileText,
      history: trimHistory(history, 7),
      question: q,
    })
    setMessages((prev) => [...prev, { role: 'user', content: q }])
    pendingQuestionRef.current = q
    setQuestion('')
    start(payload)
  }

  const busy = status === 'streaming'
  const empty = messages.length === 0

  return (
    <section className="followup">
      <h2 className="section-title">继续追问</h2>

      {empty ? (
        <>
          {busy && !text && <p className="followup-status">正在回答……</p>}
          {busy && text && <p className="followup-a">{text}</p>}
          {status === 'error' && <p className="followup-status">回答失败：{error}</p>}
        </>
      ) : (
        <div className="followup-log" ref={logRef}>
          {messages.map((message, index) => (
            <p className={message.role === 'user' ? 'followup-q' : 'followup-a'} key={index}>
              {message.content}
            </p>
          ))}
          {busy && text && <p className="followup-a">{text}</p>}
          {busy && !text && <p className="followup-status">正在回答……</p>}
          {status === 'error' && <p className="followup-status">回答失败：{error}</p>}
        </div>
      )}

      <div className="followup-input">
        <input
          className="field-input"
          type="text"
          aria-label="追问问题"
          placeholder="直接问，回车发送"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') ask()
          }}
        />
        <button className="primary-button followup-send" onClick={ask} disabled={busy}>
          发送
        </button>
      </div>
    </section>
  )
}
