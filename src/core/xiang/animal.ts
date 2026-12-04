import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const ANIMAL_SOURCE: Source = SOURCE_SHUO_GUA

/** 动物 */
export const ANIMAL: Record<number, string> = Object.freeze({
  1: '马',
  2: '羊',
  3: '雉、鳖、蟹、龟',
  4: '龙',
  5: '鸡',
  6: '豕',
  7: '狗、鼠',
  8: '牛',
})
