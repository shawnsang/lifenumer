import { CONTEXT_SECTION } from './context-structure'
import type { LifeNumberResult } from './life-number'
import type { GuaXiang } from './xiang'
import { XIANG_FIELD_LABELS } from './xiang/labels'
import type { WuxingRelation } from './wuxing'
import type { Hexagram } from './hexagrams'

export interface ContextInput {
  result: LifeNumberResult
  age: number
  gender: '男' | '女'
  innateXiang: GuaXiang
  acquiredXiang: GuaXiang
  relation: WuxingRelation
  hexagram: Hexagram
}

export interface ContextSection {
  title: string
  body: string
}

/** 各位数字相加的展示链：30 → 3 */
function rootChain(n: number): number[] {
  const chain = [n]
  let v = n
  while (v >= 10) {
    v = String(v)
      .split('')
      .reduce((acc, d) => acc + Number(d), 0)
    chain.push(v)
  }
  return chain
}

/** 除 8 的余数文案：余 0 时说明「余 0 作 8」 */
function remainderText(n: number): string {
  const r = n % 8
  return r === 0 ? '余 0 作 8' : `余 ${r}`
}

/**
 * 取象逐项文本。字段名与顺序取自取象标签表，每项带出处标注；
 * 说卦传未给色的卦不出现色行。
 */
function xiangBody(x: GuaXiang): string {
  const lines: string[] = []
  for (const { key, label } of XIANG_FIELD_LABELS) {
    const value = x[key]
    if (value === null) continue
    lines.push(`${label}：${value.value}（${value.source}）`)
  }
  return lines.join('\n')
}

export function buildContextSections(input: ContextInput): ContextSection[] {
  const { result, age, gender, innateXiang, acquiredXiang, relation, hexagram } = input
  const year = Number(result.dateString.slice(0, 4))
  const month = Number(result.dateString.slice(4, 6))
  const day = Number(result.dateString.slice(6, 8))

  const basic = [
    `出生日期：${year}年${month}月${day}日`,
    `性别：${gender}`,
    `周岁年龄：${age}`,
  ]

  const derivation = [
    `出生日期数字和：${result.digits.join('+')}=${result.sum}`,
    `先天数：${result.sum} ÷ 8 ${remainderText(result.sum)} → ${result.innate}`,
    `归元：${rootChain(result.sum).join(' → ')} → ${result.root}`,
    `后天数：${result.root} ÷ 8 ${remainderText(result.root)} → ${result.acquired}`,
    `组合数：${result.combined}`,
  ]

  const combined = [
    `卦名：${hexagram.name}`,
    `卦辞：${hexagram.judgment}`,
    `大象传：${hexagram.image}`,
    `现代意象：${hexagram.modern}`,
  ]

  const quotes = [
    `先天卦（说卦传）\n${innateXiang.quotes.join('\n')}`,
    `后天卦（说卦传）\n${acquiredXiang.quotes.join('\n')}`,
  ]

  return [
    { title: CONTEXT_SECTION.basic, body: basic.join('\n') },
    { title: CONTEXT_SECTION.derivation, body: derivation.join('\n') },
    { title: CONTEXT_SECTION.innate, body: xiangBody(innateXiang) },
    { title: CONTEXT_SECTION.acquired, body: xiangBody(acquiredXiang) },
    { title: CONTEXT_SECTION.relation, body: `${relation.wuxingText}（${relation.relation}）：${relation.meaning}` },
    { title: CONTEXT_SECTION.combined, body: combined.join('\n') },
    { title: CONTEXT_SECTION.quotes, body: quotes.join('\n') },
  ]
}

/** 拼成送给模型的完整上下文文本 */
export function buildProfileContext(input: ContextInput): string {
  return buildContextSections(input)
    .map((s) => `【${s.title}】\n${s.body}`)
    .join('\n\n')
}
