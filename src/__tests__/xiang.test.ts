import { describe, it, expect } from 'vitest'
import { XIANG, getXiang } from '../core/xiang'

const SOURCES = ['说卦传', '汉代象数', '邵雍先天']

describe('XIANG', () => {
  it('八卦取象齐备', () => {
    expect(Object.keys(XIANG).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('每卦九个维度非空且带合法出处', () => {
    for (let n = 1; n <= 8; n++) {
      const x = getXiang(n)
      for (const key of [
        'virtue', 'element', 'directionLater', 'directionEarlier',
        'family', 'body', 'animal', 'plant', 'season',
      ] as const) {
        expect(x[key].value.length, `${n} 的 ${key} 为空`).toBeGreaterThan(0)
        expect(SOURCES, `${n} 的 ${key} 出处非法`).toContain(x[key].source)
      }
      expect(x.quotes.length, `${n} 缺少原文引述`).toBeGreaterThan(0)
    }
  })

  it('五行出自汉代象数，不是说卦传', () => {
    for (let n = 1; n <= 8; n++) {
      expect(getXiang(n).element.source).toBe('汉代象数')
    }
  })

  it('卦德、家庭、身体出自说卦传', () => {
    for (let n = 1; n <= 8; n++) {
      const x = getXiang(n)
      expect(x.virtue.source).toBe('说卦传')
      expect(x.family.source).toBe('说卦传')
      expect(x.body.source).toBe('说卦传')
    }
  })

  it('抽查关键取象', () => {
    expect(getXiang(6).element.value).toBe('水')
    expect(getXiang(6).directionLater.value).toBe('正北')
    expect(getXiang(6).family.value).toBe('中男')
    expect(getXiang(6).body.value).toBe('耳')
    expect(getXiang(6).animal.value).toBe('豕')

    expect(getXiang(3).element.value).toBe('火')
    expect(getXiang(3).directionLater.value).toBe('正南')
    expect(getXiang(3).family.value).toBe('中女')
    expect(getXiang(3).body.value).toBe('目')

    expect(getXiang(1).family.value).toBe('父')
    expect(getXiang(8).family.value).toBe('母')
  })

  it('无色的卦 color 为 null', () => {
    expect(getXiang(2).color).toBeNull()
    expect(getXiang(1).color?.value).toBe('大赤')
  })

  it('越界取象抛错', () => {
    expect(() => getXiang(0)).toThrow()
    expect(() => getXiang(9)).toThrow()
  })

  it('每卦引述都覆盖卦德、身体、动物三类', () => {
    // 《说卦传》七章说卦德、九章说身体、八章说动物
    const cases: ReadonlyArray<readonly [number, string]> = [
      [1, '乾，健也'], [2, '兑，说也'], [3, '离，丽也'], [4, '震，动也'],
      [5, '巽，入也'], [6, '坎，陷也'], [7, '艮，止也'], [8, '坤，顺也'],
      [1, '乾为首'], [2, '兑为口'], [3, '离为目'], [4, '震为足'],
      [5, '巽为股'], [6, '坎为耳'], [7, '艮为手'], [8, '坤为腹'],
      [1, '乾为马'], [2, '兑为羊'], [3, '离为雉'], [4, '震为龙'],
      [5, '巽为鸡'], [6, '坎为豕'], [7, '艮为狗'], [8, '坤为牛'],
    ]
    for (const [n, quote] of cases) {
      const quotes = getXiang(n).quotes
      expect(
        quotes.some((q) => q.includes(quote)),
        `${n} 的引述缺少「${quote}」`,
      ).toBe(true)
    }
  })

  it('引述只作知识底座，不含卦象字符', () => {
    const trigramChars = '\u2630\u2631\u2632\u2633\u2634\u2635\u2636\u2637'
    for (let n = 1; n <= 8; n++) {
      for (const quote of getXiang(n).quotes) {
        for (const ch of trigramChars) {
          expect(quote.includes(ch), `${n} 的引述含卦象字符`).toBe(false)
        }
      }
    }
  })
})
