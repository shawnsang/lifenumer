import { describe, it, expect } from 'vitest'
import { generates, controls, relationOf, type Wuxing } from '../core/wuxing'

const ALL: Wuxing[] = ['木', '火', '土', '金', '水']

describe('生克规则', () => {
  it('相生链正确', () => {
    expect(generates('木', '火')).toBe(true)
    expect(generates('火', '土')).toBe(true)
    expect(generates('土', '金')).toBe(true)
    expect(generates('金', '水')).toBe(true)
    expect(generates('水', '木')).toBe(true)
    expect(generates('火', '木')).toBe(false)
  })

  it('相克链正确', () => {
    expect(controls('木', '土')).toBe(true)
    expect(controls('土', '水')).toBe(true)
    expect(controls('水', '火')).toBe(true)
    expect(controls('火', '金')).toBe(true)
    expect(controls('金', '木')).toBe(true)
    expect(controls('水', '土')).toBe(false)
  })

  it('任何五行不自生不自克', () => {
    for (const w of ALL) {
      expect(generates(w, w)).toBe(false)
      expect(controls(w, w)).toBe(false)
    }
  })

  it('任意两行之间生与克互斥', () => {
    for (const a of ALL) for (const b of ALL) {
      expect(generates(a, b) && controls(a, b)).toBe(false)
    }
  })
})

describe('relationOf', () => {
  it('同五行是比和', () => {
    const r = relationOf('水', '水')
    expect(r.relation).toBe('比和')
    expect(r.wuxingText).toBe('水同气')
  })

  it('先天生后天是体生用', () => {
    const r = relationOf('木', '火')
    expect(r.relation).toBe('体生用')
    expect(r.wuxingText).toBe('木生火')
  })

  it('后天生先天是用生体', () => {
    const r = relationOf('木', '水')
    expect(r.relation).toBe('用生体')
    expect(r.wuxingText).toBe('木得水生')
  })

  it('先天克后天是体克用', () => {
    const r = relationOf('水', '火')
    expect(r.relation).toBe('体克用')
    expect(r.wuxingText).toBe('水克火')
  })

  it('后天克先天是用克体', () => {
    const r = relationOf('火', '水')
    expect(r.relation).toBe('用克体')
    expect(r.wuxingText).toBe('火受水克')
  })

  it('关系区文案一律以体（先天）在前', () => {
    // 25 个组合的文案首个字都必须是体（先天）的五行
    for (const ti of ALL) for (const yong of ALL) {
      expect(relationOf(ti, yong).wuxingText.startsWith(ti)).toBe(true)
    }
  })

  it('五类关系恰好覆盖（五行层 25 组）', () => {
    const seen = new Set<string>()
    for (const a of ALL) for (const b of ALL) seen.add(relationOf(a, b).relation)
    expect([...seen].sort()).toEqual(['体克用', '体生用', '比和', '用克体', '用生体'].sort())
  })

  it('每类关系都有释义', () => {
    for (const a of ALL) for (const b of ALL) {
      expect(relationOf(a, b).meaning.length).toBeGreaterThan(0)
    }
  })
})

// 以下为补充用例：锁定报告页可见文案的准确字形，并穷举 25 个体用组合。

describe('五行文案', () => {
  it('比和的五行描述', () => {
    expect(relationOf('水', '水').wuxingText).toBe('水同气')
    expect(relationOf('木', '木').wuxingText).toBe('木同气')
  })

  it('体生用的五行描述', () => {
    expect(relationOf('木', '火').wuxingText).toBe('木生火')
    expect(relationOf('水', '木').wuxingText).toBe('水生木')
  })

  it('用生体的五行描述', () => {
    expect(relationOf('木', '水').wuxingText).toBe('木得水生')
    expect(relationOf('火', '木').wuxingText).toBe('火得木生')
  })

  it('体克用的五行描述', () => {
    expect(relationOf('水', '火').wuxingText).toBe('水克火')
    expect(relationOf('木', '土').wuxingText).toBe('木克土')
  })

  it('用克体的五行描述', () => {
    expect(relationOf('火', '水').wuxingText).toBe('火受水克')
    expect(relationOf('土', '木').wuxingText).toBe('土受木克')
  })

  it('体用互换时关系标签相反，且各自文案仍以自己的体在前', () => {
    expect(relationOf('水', '火').relation).toBe('体克用')
    expect(relationOf('火', '水').relation).toBe('用克体')
    expect(relationOf('水', '火').wuxingText).toBe('水克火')
    expect(relationOf('火', '水').wuxingText).toBe('火受水克')

    expect(relationOf('木', '火').relation).toBe('体生用')
    expect(relationOf('火', '木').relation).toBe('用生体')
    expect(relationOf('木', '火').wuxingText).toBe('木生火')
    expect(relationOf('火', '木').wuxingText).toBe('火得木生')
  })

  it('五行描述中的生克方向与关系一致', () => {
    for (const a of ALL) for (const b of ALL) {
      const r = relationOf(a, b)
      if (r.relation === '体生用') expect(r.wuxingText).toBe(`${a}生${b}`)
      if (r.relation === '用生体') expect(r.wuxingText).toBe(`${a}得${b}生`)
      if (r.relation === '体克用') expect(r.wuxingText).toBe(`${a}克${b}`)
      if (r.relation === '用克体') expect(r.wuxingText).toBe(`${a}受${b}克`)
      if (r.relation === '比和') expect(r.wuxingText).toBe(`${a}同气`)
    }
  })
})

describe('关系释义', () => {
  it('比和的释义', () => {
    expect(relationOf('水', '水').meaning).toBe('内外一致，本性与后天同向')
  })

  it('体生用的释义', () => {
    expect(relationOf('木', '火').meaning).toBe('本性滋养后天，付出型')
  })

  it('用生体的释义', () => {
    expect(relationOf('木', '水').meaning).toBe('环境滋养本性，得助')
  })

  it('体克用的释义', () => {
    expect(relationOf('水', '火').meaning).toBe('本性主导后天')
  })

  it('用克体的释义', () => {
    expect(relationOf('火', '水').meaning).toBe('后天环境形成压力')
  })
})

describe('二十五个体用组合', () => {
  it('五类关系各出现五次，不存在第六类', () => {
    const counts = new Map<string, number>()
    for (const a of ALL) for (const b of ALL) {
      const r = relationOf(a, b).relation
      counts.set(r, (counts.get(r) ?? 0) + 1)
    }
    expect(counts.size).toBe(5)
    for (const [relation, count] of counts) {
      expect(count, `${relation} 出现次数不符`).toBe(5)
    }
  })

  it('每个组合都落在五类关系之内且释义非空', () => {
    const relations = ['比和', '体生用', '用生体', '体克用', '用克体']
    for (const a of ALL) for (const b of ALL) {
      const r = relationOf(a, b)
      expect(relations).toContain(r.relation)
      expect(r.meaning.length).toBeGreaterThan(0)
      expect(r.wuxingText.length).toBeGreaterThan(0)
    }
  })

  it('每个组合的文案都以体（先天）为首字', () => {
    for (const ti of ALL) for (const yong of ALL) {
      expect(relationOf(ti, yong).wuxingText.startsWith(ti)).toBe(true)
    }
  })

  it('交换体用后关系必然改变（生克方向相反）', () => {
    for (const a of ALL) for (const b of ALL) {
      if (a === b) continue
      expect(relationOf(a, b).relation).not.toBe(relationOf(b, a).relation)
    }
  })
})
