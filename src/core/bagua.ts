export type Yao = 'yang' | 'yin'

/** 先天八卦数序 1–8 */
export type GuaNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export interface Gua {
  /** 先天八卦数序 1–8 */
  number: GuaNumber
  /** 卦名 */
  name: string
  /** 三爻，自下而上 */
  yao: [Yao, Yao, Yao]
}

/** 先天八卦数序：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八 */
export const GUA: Record<GuaNumber, Gua> = Object.freeze({
  1: { number: 1, name: '乾', yao: ['yang', 'yang', 'yang'] },
  2: { number: 2, name: '兑', yao: ['yang', 'yang', 'yin'] },
  3: { number: 3, name: '离', yao: ['yang', 'yin', 'yang'] },
  4: { number: 4, name: '震', yao: ['yang', 'yin', 'yin'] },
  5: { number: 5, name: '巽', yao: ['yin', 'yang', 'yang'] },
  6: { number: 6, name: '坎', yao: ['yin', 'yang', 'yin'] },
  7: { number: 7, name: '艮', yao: ['yin', 'yin', 'yang'] },
  8: { number: 8, name: '坤', yao: ['yin', 'yin', 'yin'] },
})

export function isGuaNumber(n: number): n is GuaNumber {
  return Number.isInteger(n) && n >= 1 && n <= 8
}

export function getGua(n: number): Gua {
  if (!isGuaNumber(n)) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return GUA[n]
}

/**
 * 组合卦的六爻，自下而上：下卦三爻在前，上卦三爻在后。
 * 约定：先天数作下卦，后天数作上卦。
 *
 * @param upper 上卦（后天数）
 * @param lower 下卦（先天数）
 */
export function hexagramYao(upper: number, lower: number): Yao[] {
  return [...getGua(lower).yao, ...getGua(upper).yao]
}
