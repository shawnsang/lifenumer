import { describe, expect, it } from 'vitest'
import { PROFILE_RULE_GROUPS } from '../llm/profile/rules'
import { PROFILE_SECTIONS, PROFILE_SECTION_TITLES } from '../llm/profile/sections'

describe('画像结构文件', () => {
  it('小节标题与顺序固定', () => {
    expect(PROFILE_SECTION_TITLES).toEqual([
      '一句话画像',
      '核心性格',
      '优势',
      '挑战',
      '事业',
      '感情与家庭',
      '身体',
      '方位与时令',
      '当下建议',
    ])
  })

  it('标题顺序与定义顺序一致', () => {
    expect(PROFILE_SECTION_TITLES).toEqual(PROFILE_SECTIONS.map((s) => s.title))
  })

  it('小节标识等于预期集合且互不重复', () => {
    expect(PROFILE_SECTIONS.map((s) => s.key)).toEqual([
      'summary',
      'personality',
      'strengths',
      'challenges',
      'career',
      'relationship',
      'body',
      'direction',
      'advice',
    ])
    expect(new Set(PROFILE_SECTIONS.map((s) => s.key)).size).toBe(PROFILE_SECTIONS.length)
  })

  it('每个小节的写作要求非空且互不相同', () => {
    for (const section of PROFILE_SECTIONS) {
      expect(typeof section.guide).toBe('string')
      expect(section.guide.trim().length).toBeGreaterThan(0)
    }
    expect(new Set(PROFILE_SECTIONS.map((s) => s.guide)).size).toBe(PROFILE_SECTIONS.length)
  })
})

describe('提示词规则文件', () => {
  it('按依据边界、语气、禁区分组', () => {
    expect(PROFILE_RULE_GROUPS.map((g) => g.title)).toEqual(['依据边界', '语气', '禁区'])
  })

  it('每组条目都是非空字符串', () => {
    for (const group of PROFILE_RULE_GROUPS) {
      expect(group.items.length).toBeGreaterThan(0)
      for (const item of group.items) {
        expect(typeof item).toBe('string')
        expect(item.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('规则条目互不重复', () => {
    const items = PROFILE_RULE_GROUPS.flatMap((g) => g.items)
    expect(new Set(items).size).toBe(items.length)
  })
})
