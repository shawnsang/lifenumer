import { describe, it, expect } from 'vitest'
import { HEXAGRAMS, getHexagram, getHexagramByCombined } from '../core/hexagrams'

const MATRIX: Record<number, string[]> = {
  1: ['乾为天', '天泽履', '天火同人', '天雷无妄', '天风姤', '天水讼', '天山遁', '天地否'],
  2: ['泽天夬', '兑为泽', '泽火革', '泽雷随', '泽风大过', '泽水困', '泽山咸', '泽地萃'],
  3: ['火天大有', '火泽睽', '离为火', '火雷噬嗑', '火风鼎', '火水未济', '火山旅', '火地晋'],
  4: ['雷天大壮', '雷泽归妹', '雷火丰', '震为雷', '雷风恒', '雷水解', '雷山小过', '雷地豫'],
  5: ['风天小畜', '风泽中孚', '风火家人', '风雷益', '巽为风', '风水涣', '风山渐', '风地观'],
  6: ['水天需', '水泽节', '水火既济', '水雷屯', '水风井', '坎为水', '水山蹇', '水地比'],
  7: ['山天大畜', '山泽损', '山火贲', '山雷颐', '山风蛊', '山水蒙', '艮为山', '山地剥'],
  8: ['地天泰', '地泽临', '地火明夷', '地雷复', '地风升', '地水师', '地山谦', '坤为地'],
}

describe('HEXAGRAMS', () => {
  it('共 64 卦，无重复键', () => {
    expect(Object.keys(HEXAGRAMS)).toHaveLength(64)
  })

  it('键集合恰为 8×8 全部上下卦组合', () => {
    const expected: string[] = []
    for (let upper = 1; upper <= 8; upper++) {
      for (let lower = 1; lower <= 8; lower++) expected.push(`${upper}${lower}`)
    }
    expect(Object.keys(HEXAGRAMS).sort()).toEqual(expected.sort())
  })

  it('卦名与八八矩阵逐一相符', () => {
    for (let upper = 1; upper <= 8; upper++) {
      for (let lower = 1; lower <= 8; lower++) {
        const h = getHexagram(upper, lower)
        expect(h.name, `上${upper}下${lower}`).toBe(MATRIX[upper][lower - 1])
        expect(h.upper).toBe(upper)
        expect(h.lower).toBe(lower)
        expect(h.key).toBe(`${upper}${lower}`)
      }
    }
  })

  it('每卦卦辞、大象传、现代意象齐全', () => {
    for (const h of Object.values(HEXAGRAMS)) {
      expect(h.judgment.length, `${h.name} 缺卦辞`).toBeGreaterThan(0)
      expect(h.image.length, `${h.name} 缺大象传`).toBeGreaterThan(0)
      expect(h.modern.length, `${h.name} 缺现代意象`).toBeGreaterThan(0)
    }
  })

  it('卦名唯一', () => {
    const names = Object.values(HEXAGRAMS).map((h) => h.name)
    expect(new Set(names).size).toBe(64)
  })

  it('越界取卦抛错', () => {
    expect(() => getHexagram(0, 1)).toThrow()
    expect(() => getHexagram(1, 9)).toThrow()
  })
})

describe('getHexagramByCombined', () => {
  it('组合数 63 → 先天 6 作下卦、后天 3 作上卦 → 火水未济', () => {
    const h = getHexagramByCombined('63')
    expect(h.name).toBe('火水未济')
    expect(h.lower).toBe(6)
    expect(h.upper).toBe(3)
  })

  it('组合数 54 → 先天 5 下、后天 4 上 → 雷风恒', () => {
    expect(getHexagramByCombined('54').name).toBe('雷风恒')
  })

  // 简报草稿此处的期望值写反了：规格与计划均定「先天作下卦、后天作上卦」，
  // 故 18 = 下乾上坤 = 地天泰，81 = 下坤上乾 = 天地否
  it('组合数 18 → 先天 1 下乾、后天 8 上坤 → 地天泰；81 → 天地否', () => {
    expect(getHexagramByCombined('18').name).toBe('地天泰')
    expect(getHexagramByCombined('81').name).toBe('天地否')
  })

  it('全部 64 个两位组合都取到与矩阵相符的卦', () => {
    for (let innate = 1; innate <= 8; innate++) {
      for (let acquired = 1; acquired <= 8; acquired++) {
        const h = getHexagramByCombined(`${innate}${acquired}`)
        expect(h.lower, `组合 ${innate}${acquired} 的下卦`).toBe(innate)
        expect(h.upper, `组合 ${innate}${acquired} 的上卦`).toBe(acquired)
        expect(h.name, `组合 ${innate}${acquired}`).toBe(MATRIX[acquired][innate - 1])
      }
    }
  })

  it('非法组合数抛错', () => {
    expect(() => getHexagramByCombined('9')).toThrow()
    expect(() => getHexagramByCombined('63x')).toThrow()
  })
})
