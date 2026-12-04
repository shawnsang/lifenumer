import type { GuaXiang } from './types'

/** 取象维度键：不含原文列表（原文单独成节，不进维度表） */
export type XiangFieldKey = Exclude<keyof GuaXiang, 'quotes'>

export interface XiangFieldLabel {
  key: XiangFieldKey
  label: string
}

/**
 * 取象维度在送给模型的上下文里的中文标签与顺序。
 * 以后增删维度，只改这个数组，context.ts 的组装会自动跟上。
 */
export const XIANG_FIELD_LABELS = [
  { key: 'virtue', label: '卦德' },
  { key: 'element', label: '五行' },
  { key: 'directionLater', label: '后天方位' },
  { key: 'directionEarlier', label: '先天方位' },
  { key: 'family', label: '家庭' },
  { key: 'body', label: '身体' },
  { key: 'animal', label: '动物' },
  { key: 'plant', label: '植物与物' },
  { key: 'season', label: '时令' },
  { key: 'color', label: '色' },
] as const satisfies readonly XiangFieldLabel[]
