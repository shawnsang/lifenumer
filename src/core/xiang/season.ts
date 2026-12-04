import { SOURCE_HAN_DAI } from './sources'
import type { Source } from './types'

/** 节气配属出自汉代卦气说，非《说卦传》原文 */
export const SEASON_SOURCE: Source = SOURCE_HAN_DAI

export const SEASON: Record<number, string> = Object.freeze({
  1: '立冬',
  2: '秋分',
  3: '夏至',
  4: '春分',
  5: '立夏',
  6: '冬至',
  7: '立春',
  8: '立秋',
})
