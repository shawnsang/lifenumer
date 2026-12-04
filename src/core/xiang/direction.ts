import { SOURCE_SHAO_YONG, SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

/** 后天方位（文王八卦）：依《说卦传》第五章，个别方位据孔颖达疏与郑玄注补全 */
export const DIRECTION_LATER_SOURCE: Source = SOURCE_SHUO_GUA
/** 先天方位出自北宋邵雍先天图，非伏羲所定 */
export const DIRECTION_EARLIER_SOURCE: Source = SOURCE_SHAO_YONG

export const DIRECTION_LATER: Record<number, string> = Object.freeze({
  1: '西北',
  2: '正西',
  3: '正南',
  4: '正东',
  5: '东南',
  6: '正北',
  7: '东北',
  8: '西南',
})

export const DIRECTION_EARLIER: Record<number, string> = Object.freeze({
  1: '南',
  2: '东南',
  3: '正东',
  4: '东北',
  5: '西南',
  6: '正西',
  7: '西北',
  8: '正北',
})
