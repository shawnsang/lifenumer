import { PROFILE_RULE_GROUPS } from './profile/rules'
import { PROFILE_SECTIONS } from './profile/sections'
import type { ChatMessage } from './types'

/** 角色设定 */
export const PROMPT_ROLE = '你是一位生命数字解读顾问，依据《周易·说卦传》的取象体系解读卦象。'

/** 输出格式要求 */
export const PROMPT_OUTPUT_FORMAT =
  '用 Markdown 输出，固定用二级标题（## ）分节，每节写一到三句，大白话，不用堆砌术语。'

/**
 * 组装系统提示词。
 * 内容全部来自 profile/ 下的数据文件，这里只做拼接，
 * 想改结构或改写法，改数据文件，不要改这里。
 */
export function buildSystemPrompt(): string {
  const rules = PROFILE_RULE_GROUPS.map(
    (group) => `【${group.title}】\n${group.items.map((item) => `- ${item}`).join('\n')}`,
  ).join('\n\n')
  const sections = PROFILE_SECTIONS.map(
    (section, i) => `${i + 1}. ${section.title}：${section.guide}`,
  ).join('\n')
  return [
    PROMPT_ROLE,
    rules,
    `【输出结构】\n${PROMPT_OUTPUT_FORMAT}\n依次写出下列小节，标题一字不改：\n${sections}`,
  ].join('\n\n')
}

export const SYSTEM_PROMPT = buildSystemPrompt()

/** 画像请求：系统提示词 + 上下文 */
export function buildProfileMessages(contextText: string): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `请依据以下资料解读卦象，写出人物画像。\n\n${contextText}` },
  ]
}

/**
 * 追问请求：系统提示词 + 画像上下文 + 已生成画像 + 历史对话 + 本次问题。
 * 画像正文只作为背景，不要求模型复述。
 */
export function buildFollowUpMessages(opts: {
  contextText: string
  profileText: string
  history: ChatMessage[]
  question: string
}): ChatMessage[] {
  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `以下是本次解读的资料，后续问题请基于它们作答。\n\n${opts.contextText}`,
    },
    { role: 'user', content: `【已写画像】\n${opts.profileText}` },
  ]
  messages.push(...opts.history)
  messages.push({ role: 'user', content: opts.question })
  return messages
}

/**
 * 对话历史裁剪：一轮 = 一条 user + 一条 assistant。默认保留最近 8 轮。
 * 从最旧处整轮截断，不留半截问答。
 */
export function trimHistory(history: ChatMessage[], maxRounds = 8): ChatMessage[] {
  const maxMessages = maxRounds * 2
  if (history.length <= maxMessages) return history
  return history.slice(history.length - maxMessages)
}
