import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const FAMILY_SOURCE: Source = SOURCE_SHUO_GUA

/** 家庭角色 */
export const FAMILY: Record<number, string> = Object.freeze({
  1: '父',
  2: '少女',
  3: '中女',
  4: '长男',
  5: '长女',
  6: '中男',
  7: '少男',
  8: '母',
})
