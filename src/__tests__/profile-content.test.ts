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

  it('每个小节都有稳定标识与写作要求', () => {
    expect(PROFILE_SECTIONS.every((s) => s.key.length > 0)).toBe(true)
    expect(PROFILE_SECTIONS.every((s) => s.guide.length > 0)).toBe(true)
  })

  it('小节标识不重复', () => {
    const keys = PROFILE_SECTIONS.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('提示词规则文件', () => {
  it('按依据边界、语气、禁区分组', () => {
    expect(PROFILE_RULE_GROUPS.map((g) => g.title)).toEqual(['依据边界', '语气', '禁区'])
  })

  it('每组都有条目', () => {
    expect(PROFILE_RULE_GROUPS.every((g) => g.items.length > 0)).toBe(true)
  })
})
