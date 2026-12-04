import { describe, expect, it } from 'vitest'
import { PROMPT_OUTPUT_FORMAT, PROMPT_ROLE } from '../llm/profile/format'
import { PROFILE_RULE_GROUPS } from '../llm/profile/rules'
import { PROFILE_SECTIONS } from '../llm/profile/sections'
import {
  FOLLOWUP_CONTEXT_INSTRUCTION,
  PROFILE_DRAFT_LABEL,
  PROFILE_REQUEST_INSTRUCTION,
  PROMPT_GROUP_HEADING_TEMPLATE,
  PROMPT_OUTPUT_BLOCK_TEMPLATE,
  PROMPT_OUTPUT_HEADING,
  PROMPT_SECTION_LINE_TEMPLATE,
  PROMPT_SECTION_ORDER_HINT,
} from '../llm/profile/templates'
import { SYSTEM_PROMPT, buildFollowUpMessages, buildProfileMessages, trimHistory } from '../llm/prompts'
// ?raw 导入拿到源码原文，用于「prompts.ts 不含硬编码文案」的源码级守卫
import promptsSource from '../llm/prompts.ts?raw'
import { contentLiterals, findPromptCopyViolations } from './helpers/prompt-guard'

/** 模板占位符替换，与 prompts.ts 里的拼装规则一致 */
function fill(template: string, values: Record<string, string>): string {
  let out = template
  for (const [key, value] of Object.entries(values)) {
    out = out.split(`{${key}}`).join(value)
  }
  return out
}

describe('SYSTEM_PROMPT', () => {
  it('包含角色句与输出格式句', () => {
    expect(SYSTEM_PROMPT).toContain(PROMPT_ROLE)
    expect(SYSTEM_PROMPT).toContain(PROMPT_OUTPUT_FORMAT)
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

  it('由数据文件拼装：角色句 + 每个规则分组 + 输出结构块', () => {
    const blocks = SYSTEM_PROMPT.split('\n\n')
    // 角色句 1 块 + 规则分组若干块 + 输出结构 1 块
    expect(blocks).toHaveLength(PROFILE_RULE_GROUPS.length + 2)
    expect(blocks[0]).toBe(PROMPT_ROLE)
    for (const group of PROFILE_RULE_GROUPS) {
      const heading = fill(PROMPT_GROUP_HEADING_TEMPLATE, { title: group.title })
      const body = group.items.map((item) => `- ${item}`).join('\n')
      expect(blocks).toContain(`${heading}\n${body}`)
    }
    const sectionLines = PROFILE_SECTIONS.map((section, i) =>
      fill(PROMPT_SECTION_LINE_TEMPLATE, {
        index: String(i + 1),
        title: section.title,
        guide: section.guide,
      }),
    )
    const outputBlock = fill(PROMPT_OUTPUT_BLOCK_TEMPLATE, {
      heading: PROMPT_OUTPUT_HEADING,
      format: PROMPT_OUTPUT_FORMAT,
      hint: PROMPT_SECTION_ORDER_HINT,
      sections: sectionLines.join('\n'),
    })
    expect(blocks[blocks.length - 1]).toBe(outputBlock)
  })
})

describe('prompts.ts 只做拼接', () => {
  it('源码里不出现数据文件里的任何内容字面量', () => {
    expect(findPromptCopyViolations(promptsSource)).toEqual([])
  })

  it('守卫覆盖到模板文案常量', () => {
    // 数据文件里的内容字面量集合必须包含模板文案，否则守卫会漏掉它们
    for (const literal of [
      PROMPT_OUTPUT_HEADING,
      PROMPT_SECTION_ORDER_HINT,
      PROFILE_REQUEST_INSTRUCTION,
      FOLLOWUP_CONTEXT_INSTRUCTION,
      PROFILE_DRAFT_LABEL,
    ]) {
      expect(contentLiterals()).toContain(literal)
    }
  })

  it('守卫不是空洞的：把一句文案塞回源码就会被抓出来', () => {
    // 探针：在源码副本里塞一句模板文案，守卫必须报出违规
    const polluted = `${promptsSource}\nconst LEAK = '${PROFILE_DRAFT_LABEL}'\n`
    expect(findPromptCopyViolations(promptsSource)).toEqual([])
    expect(findPromptCopyViolations(polluted).length).toBeGreaterThan(0)
  })
})

describe('buildProfileMessages', () => {
  it('系统提示词在前，上下文作为 user 消息在后', () => {
    const msgs = buildProfileMessages('【基本事实】……')
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('system')
    expect(msgs[1].role).toBe('user')
    expect(msgs[1].content).toContain(PROFILE_REQUEST_INSTRUCTION)
    expect(msgs[1].content).toContain('【基本事实】')
  })
})

describe('trimHistory', () => {
  /** 造一段 user / assistant 交替的对话历史 */
  function historyOf(length: number) {
    return Array.from({ length }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `第${i}条`,
    }))
  }

  it('默认只保留最近 8 轮', () => {
    // 24 条 = 12 轮，超过默认上限 8 轮，裁剪后剩 16 条（8 轮）
    const trimmed = trimHistory(historyOf(24))
    expect(trimmed).toHaveLength(16)
    expect(trimmed[0].content).toBe('第8条')
    expect(trimmed[0].role).toBe('user')
    expect(trimmed[15].role).toBe('assistant')
  })

  it('长度恰为上限时原样返回', () => {
    const history = historyOf(16)
    expect(trimHistory(history)).toEqual(history)
  })

  it('超过上限一条时裁剪，并对齐到轮边界', () => {
    // 17 条：先按条数截出 16 条，段首条是 assistant（其 user 问题已被裁掉），再丢一条
    const trimmed = trimHistory(historyOf(17))
    expect(trimmed).toHaveLength(15)
    expect(trimmed[0].role).toBe('user')
    expect(trimmed[0].content).toBe('第2条')
  })

  it('奇数长度时保留段首条不是 assistant', () => {
    const trimmed = trimHistory(historyOf(25))
    expect(trimmed[0].role).not.toBe('assistant')
    expect(trimmed[0].role).toBe('user')
    expect(trimmed).toHaveLength(15)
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
    expect(msgs[1].content).toContain(FOLLOWUP_CONTEXT_INSTRUCTION)
    expect(msgs[1].content).toContain('【基本事实】')
    expect(msgs[2].content).toContain(PROFILE_DRAFT_LABEL)
    expect(msgs[2].content).toContain('## 核心性格')
    expect(msgs[3].role).toBe('user')
    expect(msgs[3].content).toBe('上一问')
    expect(msgs[4].role).toBe('user')
    expect(msgs[4].content).toBe('下一问')
  })
})
