export type Wuxing = '木' | '火' | '土' | '金' | '水'

export type Relation = '比和' | '体生用' | '用生体' | '体克用' | '用克体'

export interface WuxingRelation {
  relation: Relation
  /** 关系区文案，一律以体（先天）在前，如「水克火」「火受水克」 */
  wuxingText: string
  /** 体用层面的含义 */
  meaning: string
}

const SHENG: Record<Wuxing, Wuxing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }
const KE: Record<Wuxing, Wuxing> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }

/** a 生 b */
export function generates(a: Wuxing, b: Wuxing): boolean {
  return SHENG[a] === b
}

/** a 克 b */
export function controls(a: Wuxing, b: Wuxing): boolean {
  return KE[a] === b
}

const MEANING: Record<Relation, string> = {
  比和: '内外一致，本性与后天同向',
  体生用: '本性滋养后天，付出型',
  用生体: '环境滋养本性，得助',
  体克用: '本性主导后天',
  用克体: '后天环境形成压力',
}

/**
 * ti 为先天卦五行（体），yong 为后天卦五行（用）。
 *
 * wuxingText 是用户可见的关系区文案，一律以体（先天）在前，
 * 与报告页「先天在左、后天在右」的版式读向一致。
 */
export function relationOf(ti: Wuxing, yong: Wuxing): WuxingRelation {
  let relation: Relation
  let wuxingText: string

  if (ti === yong) {
    relation = '比和'
    wuxingText = `${ti}同气`
  } else if (generates(ti, yong)) {
    relation = '体生用'
    wuxingText = `${ti}生${yong}`
  } else if (generates(yong, ti)) {
    relation = '用生体'
    wuxingText = `${ti}得${yong}生`
  } else if (controls(ti, yong)) {
    relation = '体克用'
    wuxingText = `${ti}克${yong}`
  } else {
    relation = '用克体'
    wuxingText = `${ti}受${yong}克`
  }

  return { relation, wuxingText, meaning: MEANING[relation] }
}
