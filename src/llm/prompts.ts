import {
  FOLLOWUP_CONTEXT_INSTRUCTION,
  PROFILE_DRAFT_LABEL,
  PROFILE_REQUEST_INSTRUCTION,
  PROFILE_RULE_GROUPS,
  PROFILE_SECTIONS,
  PROMPT_GROUP_HEADING_TEMPLATE,
  PROMPT_OUTPUT_BLOCK_TEMPLATE,
  PROMPT_OUTPUT_FORMAT,
  PROMPT_OUTPUT_HEADING,
  PROMPT_ROLE,
  PROMPT_SECTION_LINE_TEMPLATE,
  PROMPT_SECTION_ORDER_HINT,
} from './profile'
import type { ChatMessage } from './types'

// 角色句与格式句的内容在 profile/format.ts，这里只引用，不复制
export { PROMPT_OUTPUT_FORMAT, PROMPT_ROLE } from './profile'

/**
 * 模板占位符替换：把模板里的 {name} 换成给定内容。
 * 模板本身在 profile/templates.ts，这里只做替换，不写任何内容文案。
 */
function fill(template: string, values: Record<string, string>): string {
  let out = template
  for (const [key, value] of Object.entries(values)) {
    out = out.split(`{${key}}`).join(value)
  }
  return out
}

/**
 * 组装系统提示词。
 * 内容全部来自 profile/ 下的数据文件，这里只做拼接，
 * 想改结构或改写法，改数据文件，不要改这里。
 */
export function buildSystemPrompt(): string {
  const rules = PROFILE_RULE_GROUPS.map(
    (group) =>
      `${fill(PROMPT_GROUP_HEADING_TEMPLATE, { title: group.title })}\n${group.items
        .map((item) => `- ${item}`)
        .join('\n')}`,
  ).join('\n\n')
  const sections = PROFILE_SECTIONS.map((section, i) =>
    fill(PROMPT_SECTION_LINE_TEMPLATE, {
      index: String(i + 1),
      title: section.title,
      guide: section.guide,
    }),
  ).join('\n')
  const outputBlock = fill(PROMPT_OUTPUT_BLOCK_TEMPLATE, {
    heading: PROMPT_OUTPUT_HEADING,
    format: PROMPT_OUTPUT_FORMAT,
    hint: PROMPT_SECTION_ORDER_HINT,
    sections,
  })
  return [PROMPT_ROLE, rules, outputBlock].join('\n\n')
}

export const SYSTEM_PROMPT = buildSystemPrompt()

/** 画像请求：系统提示词 + 上下文 */
export function buildProfileMessages(contextText: string): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `${PROFILE_REQUEST_INSTRUCTION}\n\n${contextText}` },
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
      content: `${FOLLOWUP_CONTEXT_INSTRUCTION}\n\n${opts.contextText}`,
    },
    { role: 'user', content: `${PROFILE_DRAFT_LABEL}\n${opts.profileText}` },
  ]
  messages.push(...opts.history)
  messages.push({ role: 'user', content: opts.question })
  return messages
}

/**
 * 对话历史裁剪：一轮 = 一条 user + 一条 assistant。默认上限 8 轮（16 条）。
 *
 * 先按条数从最旧处截断，再对齐段首：若保留段的首条是 assistant，
 * 说明它对应的 user 问题已经被裁掉，丢弃这条，避免把无头的模型回答送进追问请求。
 * 因此历史长度为奇数时，实际保留的是 7 个完整轮加 1 条未应答的 user 提问。
 */
export function trimHistory(history: ChatMessage[], maxRounds = 8): ChatMessage[] {
  const maxMessages = maxRounds * 2
  if (history.length <= maxMessages) return history
  const kept = history.slice(history.length - maxMessages)
  if (kept[0]?.role === 'assistant') return kept.slice(1)
  return kept
}
