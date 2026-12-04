import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const VIRTUE_SOURCE: Source = SOURCE_SHUO_GUA

/** 卦德：乾健、兑悦、离丽、震动、巽入、坎陷、艮止、坤顺 */
export const VIRTUE: Record<number, string> = Object.freeze({
  1: '健',
  2: '悦',
  3: '丽',
  4: '动',
  5: '入',
  6: '陷',
  7: '止',
  8: '顺',
})
