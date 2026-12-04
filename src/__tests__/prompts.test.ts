import { describe, expect, it } from 'vitest'
import { PROFILE_RULE_GROUPS } from '../llm/profile/rules'
import { PROFILE_SECTIONS } from '../llm/profile/sections'
import {
  SYSTEM_PROMPT,
  buildFollowUpMessages,
  buildProfileMessages,
  buildSystemPrompt,
  trimHistory,
} from '../llm/prompts'

describe('SYSTEM_PROMPT', () => {
  it('包含角色与输出结构要求', () => {
    expect(SYSTEM_PROMPT).toContain('生命数字解读顾问')
    expect(SYSTEM_PROMPT).toContain('二级标题')
  })

  it('包含全部小节标题', () => {
    for (const section of PROFILE_SECTIONS) {
      expect(SYSTEM_PROMPT).toContain(section.title)
    }
  })

  it('包含全部规则条目', () => {
    for (const group of PROFILE_RULE_GROUPS) {
      for (const item of group.items) {
        expect(SYSTEM_PROMPT).toContain(item)
      }
    }
  })

  it('提示词完全由数据文件拼装，不额外写死内容', () => {
    expect(buildSystemPrompt()).toBe(SYSTEM_PROMPT)
    expect(SYSTEM_PROMPT).toContain('不做医疗')
  })
})

describe('buildProfileMessages', () => {
  it('系统提示词在前，上下文作为 user 消息在后', () => {
    const msgs = buildProfileMessages('【基本事实】……')
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('system')
    expect(msgs[1].role).toBe('user')
    expect(msgs[1].content).toContain('【基本事实】')
  })
})

describe('trimHistory', () => {
  it('默认只保留最近 8 轮', () => {
    // 24 条消息 = 12 轮，超过上限 8 轮（16 条），裁剪后保留最近 8 轮
    const history = Array.from({ length: 24 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `第${i}条`,
    }))
    const trimmed = trimHistory(history)
    expect(trimmed).toHaveLength(16)
    expect(trimmed[0].content).toBe('第8条')
  })

  it('历史为空时返回空数组', () => {
    expect(trimHistory([])).toEqual([])
  })

  it('不足上限时原样返回', () => {
    const history = [{ role: 'user' as const, content: '你好' }]
    expect(trimHistory(history)).toEqual(history)
  })
})

describe('buildFollowUpMessages', () => {
  it('依次为系统、画像上下文、历史、问题', () => {
    const msgs = buildFollowUpMessages({
      contextText: '【基本事实】……',
      profileText: '## 核心性格\n……',
      history: [{ role: 'user', content: '上一问' }],
      question: '下一问',
    })
    expect(msgs[0].role).toBe('system')
    expect(msgs[1].content).toContain('【基本事实】')
    expect(msgs[2].content).toContain('## 核心性格')
    expect(msgs[3].role).toBe('user')
    expect(msgs[3].content).toBe('上一问')
    expect(msgs[4].role).toBe('user')
    expect(msgs[4].content).toBe('下一问')
  })
})
