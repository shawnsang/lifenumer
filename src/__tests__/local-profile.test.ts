import { describe, expect, it } from 'vitest'
import { getHexagramByCombined } from '../core/hexagrams'
import { getXiang } from '../core/xiang'
import { relationOf } from '../core/wuxing'
import {
  LOCAL_PROFILE_CONTENT,
  LOCAL_PROFILE_FALLBACK,
  type LocalProfileVirtue,
} from '../core/local-profile-content'
import { buildLocalProfile } from '../core/local-profile'
import type { GuaXiang } from '../core/xiang/types'

const VIRTUES: LocalProfileVirtue[] = ['健', '悦', '丽', '动', '入', '陷', '止', '顺']

function makeInput(innate: number, acquired: number) {
  const innateXiang = getXiang(innate)
  const acquiredXiang = getXiang(acquired)
  return {
    innateXiang,
    acquiredXiang,
    hexagram: getHexagramByCombined(`${innate}${acquired}`),
    relation: relationOf(innateXiang.element.value, acquiredXiang.element.value),
  }
}

describe('buildLocalProfile', () => {
  it('全部 8×8 卦德组合生成稳定且顺序固定的三段非空画像', () => {
    for (let innate = 1; innate <= 8; innate += 1) {
      for (let acquired = 1; acquired <= 8; acquired += 1) {
        const input = makeInput(innate, acquired)
        const output = buildLocalProfile(input)
        const repeated = buildLocalProfile(input)
        const sections = output.split('\n\n')

        expect(output).toBe(repeated)
        expect(sections).toHaveLength(3)
        expect(sections.map((section) => section.split('\n')[0])).toEqual([
          '## 性格倾向',
          '## 兴趣与偏好',
          '## 综合提示',
        ])
        expect(sections.every((section) => section.trim().length > 0)).toBe(true)
      }
    }
  })

  it('性格取先天卦德，兴趣偏好取后天卦德', () => {
    const output = buildLocalProfile(makeInput(1, 8))
    expect(output).toContain(LOCAL_PROFILE_CONTENT['健'].personality)
    expect(output).toContain(LOCAL_PROFILE_CONTENT['顺'].interests)
    expect(output).not.toContain(LOCAL_PROFILE_CONTENT['顺'].personality)
    expect(output).not.toContain(LOCAL_PROFILE_CONTENT['健'].interests)
  })

  it('综合提示包含组合卦名、现代意象与体用关系含义', () => {
    const input = makeInput(6, 3)
    const output = buildLocalProfile(input)
    expect(output).toContain(input.hexagram.name)
    expect(output).toContain(input.hexagram.modern)
    expect(output).toContain(input.relation.meaning)
    expect(output).toContain('以上内容仅供自我观察参考，不构成诊断或确定判断。')
  })

  it('未知卦德使用精确中性 fallback，且不泄漏 undefined', () => {
    const input = makeInput(1, 2)
    const unknownInnate: GuaXiang = {
      ...input.innateXiang,
      virtue: { ...input.innateXiang.virtue, value: '未知' },
    }
    const unknownAcquired: GuaXiang = {
      ...input.acquiredXiang,
      virtue: { ...input.acquiredXiang.virtue, value: '未知' },
    }
    const output = buildLocalProfile({
      ...input,
      innateXiang: unknownInnate,
      acquiredXiang: unknownAcquired,
    })
    expect(output).toContain(LOCAL_PROFILE_FALLBACK.personality)
    expect(output).toContain(LOCAL_PROFILE_FALLBACK.interests)
    expect(output).not.toContain('undefined')
    expect(output.trim().length).toBeGreaterThan(0)
  })

  it('只组合画像文案，不序列化取象对象、出处或说卦传原文', () => {
    const input = makeInput(5, 6)
    const output = buildLocalProfile(input)
    expect(output).not.toContain('说卦传')
    expect(output).not.toContain('汉代象数')
    expect(output).not.toContain('邵雍先天')
    for (const quote of [...input.innateXiang.quotes, ...input.acquiredXiang.quotes]) {
      expect(output).not.toContain(quote)
    }
    expect(output).not.toContain('"source"')
    expect(output).not.toContain('"quotes"')
  })

  it('画像内容表恰好覆盖八种卦德且文案非空', () => {
    expect(Object.keys(LOCAL_PROFILE_CONTENT).sort()).toEqual([...VIRTUES].sort())
    for (const virtue of VIRTUES) {
      expect(LOCAL_PROFILE_CONTENT[virtue].personality.trim()).not.toBe('')
      expect(LOCAL_PROFILE_CONTENT[virtue].interests.trim()).not.toBe('')
    }
  })
})
