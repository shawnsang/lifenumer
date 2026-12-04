import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const BODY_SOURCE: Source = SOURCE_SHUO_GUA

/** 身体部位 */
export const BODY: Record<number, string> = Object.freeze({
  1: '首',
  2: '口',
  3: '目',
  4: '足',
  5: '股',
  6: '耳',
  7: '手',
  8: '腹',
})
