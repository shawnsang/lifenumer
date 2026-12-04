import type { Wuxing } from '../wuxing'
import { SOURCE_HAN_DAI } from './sources'
import type { Source } from './types'

/** 五行出自汉代卦气说，非《说卦传》原文 */
export const ELEMENT_SOURCE: Source = SOURCE_HAN_DAI

export const ELEMENT: Record<number, Wuxing> = Object.freeze({
  1: '金',
  2: '金',
  3: '火',
  4: '木',
  5: '木',
  6: '水',
  7: '土',
  8: '土',
})
