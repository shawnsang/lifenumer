import { describe, it, expect } from 'vitest'
import { GUA, getGua, hexagramYao, isGuaNumber } from '../core/bagua'

describe('GUA', () => {
  it('八卦齐备且数序正确', () => {
    expect(Object.keys(GUA).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => getGua(n).name)).toEqual([
      '乾', '兑', '离', '震', '巽', '坎', '艮', '坤',
    ])
  })

  it('爻象与卦名对应（自下而上）', () => {
    expect(getGua(1).yao).toEqual(['yang', 'yang', 'yang']) // 乾三连
    expect(getGua(2).yao).toEqual(['yang', 'yang', 'yin']) // 兑上缺
    expect(getGua(3).yao).toEqual(['yang', 'yin', 'yang']) // 离中虚
    expect(getGua(4).yao).toEqual(['yang', 'yin', 'yin']) // 震仰盂
    expect(getGua(5).yao).toEqual(['yin', 'yang', 'yang']) // 巽下断
    expect(getGua(6).yao).toEqual(['yin', 'yang', 'yin']) // 坎中满
    expect(getGua(7).yao).toEqual(['yin', 'yin', 'yang']) // 艮覆碗
    expect(getGua(8).yao).toEqual(['yin', 'yin', 'yin']) // 坤六断
  })

  it('越界取卦抛错', () => {
    expect(() => getGua(0)).toThrow('卦数必须在 1–8 之间')
    expect(() => getGua(9)).toThrow('卦数必须在 1–8 之间')
  })

  it('isGuaNumber 只接受 1–8 的整数', () => {
    expect(isGuaNumber(1)).toBe(true)
    expect(isGuaNumber(8)).toBe(true)
    expect(isGuaNumber(0)).toBe(false)
    expect(isGuaNumber(9)).toBe(false)
    expect(isGuaNumber(1.5)).toBe(false)
    expect(isGuaNumber(NaN)).toBe(false)
  })

  it('GUA 已冻结，外部无法改写卦象', () => {
    expect(Object.isFrozen(GUA)).toBe(true)
  })

  it('卦号与键一致，且取回同一实例', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(getGua(n).number).toBe(n)
      expect(getGua(n)).toBe(GUA[n as keyof typeof GUA])
    }
  })
})

describe('hexagramYao', () => {
  it('首参数为上卦、次参数为下卦，六爻自下而上排列', () => {
    // 上巽(5) 下乾(1) = 风天小畜：自下而上 阳阳阳阴阳阳
    expect(hexagramYao(5, 1)).toEqual(['yang', 'yang', 'yang', 'yin', 'yang', 'yang'])
  })

  it('八纯卦上下相同', () => {
    expect(hexagramYao(1, 1)).toEqual(['yang', 'yang', 'yang', 'yang', 'yang', 'yang'])
    expect(hexagramYao(8, 8)).toEqual(['yin', 'yin', 'yin', 'yin', 'yin', 'yin'])
  })

  it('八纯卦的六爻为三爻卦象重复两遍', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(hexagramYao(n, n)).toEqual([...getGua(n).yao, ...getGua(n).yao])
    }
  })

  it('全部 64 组合的六爻内容与顺序都正确', () => {
    for (let innate = 1; innate <= 8; innate++) {
      for (let acquired = 1; acquired <= 8; acquired++) {
        expect(hexagramYao(innate, acquired)).toEqual([
          ...getGua(acquired).yao,
          ...getGua(innate).yao,
        ])
      }
    }
  })

  it('上下卦越界抛错', () => {
    expect(() => hexagramYao(0, 1)).toThrow()
    expect(() => hexagramYao(1, 9)).toThrow()
  })
})
