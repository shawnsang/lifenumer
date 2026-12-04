import { describe, expect, it } from 'vitest'
import { calculateLifeNumber } from '../core/life-number'
import { getXiang } from '../core/xiang'
import { relationOf } from '../core/wuxing'
import { getHexagramByCombined } from '../core/hexagrams'
import { buildContextSections, buildProfileContext } from '../core/context'

function sample() {
  const result = calculateLifeNumber(1990, 5, 15)
  const innate = getXiang(result.innate)
  const acquired = getXiang(result.acquired)
  return {
    result,
    age: 36,
    gender: '女' as const,
    innateXiang: innate,
    acquiredXiang: acquired,
    relation: relationOf(innate.element.value, acquired.element.value),
    hexagram: getHexagramByCombined(result.combined),
  }
}

describe('buildContextSections', () => {
  it('包含设计文档第 6.1 节要求的七个小节', () => {
    const titles = buildContextSections(sample()).map((s) => s.title)
    expect(titles).toEqual([
      '基本事实',
      '推演',
      '先天卦',
      '后天卦',
      '体用关系',
      '组合卦',
      '取象原文',
    ])
  })

  it('基本事实含出生日期、性别与周岁年龄', () => {
    const body = buildContextSections(sample())[0].body
    expect(body).toContain('1990年5月15日')
    expect(body).toContain('女')
    expect(body).toContain('36')
  })

  it('推演含数字和、先天数、归元、后天数与组合数', () => {
    const body = buildContextSections(sample())[1].body
    expect(body).toContain('1+9+9+0+0+5+1+5=30')
    expect(body).toContain('先天数：30 ÷ 8 余 6 → 6')
    expect(body).toContain('归元：30 → 3 → 3')
    expect(body).toContain('后天数：3 ÷ 8 余 3 → 3')
    expect(body).toContain('组合数：63')
  })

  it('先天卦小节逐项带出处标注', () => {
    const body = buildContextSections(sample())[2].body
    expect(body).toContain('卦德：陷（说卦传）')
    expect(body).toContain('五行：水（汉代象数）')
    expect(body).toContain('先天方位：正西（邵雍先天）')
    expect(body).toContain('时令：冬至（汉代象数）')
  })

  it('说卦传未给颜色的卦不出现色行', () => {
    const base = sample()
    const body = buildContextSections({
      ...base,
      innateXiang: { ...base.innateXiang, color: null },
    })[2].body
    expect(body).not.toContain('色：')
  })

  it('体用关系小节写明关系类型与含义', () => {
    const body = buildContextSections(sample())[4].body
    expect(body).toContain('水克火（体克用）')
  })

  it('组合卦小节含卦名、卦辞与大象传', () => {
    const body = buildContextSections(sample())[5].body
    expect(body).toContain('火水未济')
    expect(body.length).toBeGreaterThan(30)
  })

  it('取象原文小节收录两卦的说卦传条目', () => {
    const base = sample()
    const body = buildContextSections(base)[6].body
    expect(body).toContain('说卦传')
    expect(body).toContain(base.innateXiang.quotes[0])
    expect(body).toContain(base.acquiredXiang.quotes[0])
  })
})

describe('buildProfileContext', () => {
  it('把七个小节拼成一段文本，标题带方括号', () => {
    const text = buildProfileContext(sample())
    expect(text).toContain('【基本事实】')
    expect(text).toContain('【取象原文】')
    expect(text.split('\n\n')).toHaveLength(7)
  })
})
