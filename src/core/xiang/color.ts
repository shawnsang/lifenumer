import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const COLOR_SOURCE: Source = SOURCE_SHUO_GUA

/** 颜色：《说卦传》未给色的卦记 null */
export const COLOR: Record<number, string | null> = Object.freeze({
  1: '大赤',
  2: null,
  3: null,
  4: '玄黄',
  5: '白',
  6: '赤',
  7: null,
  8: '黑',
})
