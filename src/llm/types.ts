export type ChatRole = 'system' | 'user' | 'assistant'

export interface ChatMessage {
  role: ChatRole
  content: string
}

/** 非敏感配置：接口地址、模型名、主题，持久化在应用配置存储里 */
export interface AppSettings {
  baseUrl: string
  model: string
  theme: string
}

/** 一次流式请求的载荷；requestId 由前端生成 */
export interface ChatRequestPayload {
  requestId: string
  messages: ChatMessage[]
  model: string
}
