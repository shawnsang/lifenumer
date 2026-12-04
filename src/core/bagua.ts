export type Yao = 'yang' | 'yin'

export interface Gua {
  /** 先天八卦数序 1–8 */
  number: number
  /** 卦名 */
  name: string
  /** 三爻，自下而上 */
  yao: [Yao, Yao, Yao]
}

/** 先天八卦数序：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八 */
export const GUA: Record<number, Gua> = {
  1: { number: 1, name: '乾', yao: ['yang', 'yang', 'yang'] },
  2: { number: 2, name: '兑', yao: ['yang', 'yang', 'yin'] },
  3: { number: 3, name: '离', yao: ['yang', 'yin', 'yang'] },
  4: { number: 4, name: '震', yao: ['yang', 'yin', 'yin'] },
  5: { number: 5, name: '巽', yao: ['yin', 'yang', 'yang'] },
  6: { number: 6, name: '坎', yao: ['yin', 'yang', 'yin'] },
  7: { number: 7, name: '艮', yao: ['yin', 'yin', 'yang'] },
  8: { number: 8, name: '坤', yao: ['yin', 'yin', 'yin'] },
}

export function getGua(n: number): Gua {
  const gua = GUA[n]
  if (!gua) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return gua
}

/**
 * 组合卦的六爻，自下而上：下卦三爻在前，上卦三爻在后。
 * 约定：先天数作下卦，后天数作上卦。
 */
export function hexagramYao(upper: number, lower: number): Yao[] {
  return [...getGua(lower).yao, ...getGua(upper).yao]
}
