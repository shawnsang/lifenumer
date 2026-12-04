import type { Wuxing } from '../wuxing'

/** 出处标注：说卦传原文、汉代象数、邵雍先天图 */
export type Source = '说卦传' | '汉代象数' | '邵雍先天'

export interface XiangField {
  value: string
  source: Source
}

/** 五行字段：取值收紧为 Wuxing 联合类型，写错在编译期报错 */
export interface WuxingField {
  value: Wuxing
  source: Source
}

export interface GuaXiang {
  /** 卦德 */
  virtue: XiangField
  /** 五行 */
  element: WuxingField
  /** 后天方位（文王八卦） */
  directionLater: XiangField
  /** 先天方位（邵雍先天图） */
  directionEarlier: XiangField
  /** 家庭角色 */
  family: XiangField
  /** 身体部位 */
  body: XiangField
  /** 动物 */
  animal: XiangField
  /** 植物与物 */
  plant: XiangField
  /** 时令 */
  season: XiangField
  /** 颜色，说卦传未给则为空 */
  color: XiangField | null
  /** 说卦传原文 */
  quotes: string[]
}
