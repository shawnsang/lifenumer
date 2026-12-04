import { PROMPT_OUTPUT_FORMAT, PROMPT_ROLE } from '../../llm/profile/format'
import { PROFILE_RULE_GROUPS } from '../../llm/profile/rules'
import { PROFILE_SECTIONS } from '../../llm/profile/sections'
import {
  FOLLOWUP_CONTEXT_INSTRUCTION,
  PROFILE_DRAFT_LABEL,
  PROFILE_REQUEST_INSTRUCTION,
  PROMPT_GROUP_HEADING_TEMPLATE,
  PROMPT_OUTPUT_BLOCK_TEMPLATE,
  PROMPT_OUTPUT_HEADING,
  PROMPT_SECTION_LINE_TEMPLATE,
  PROMPT_SECTION_ORDER_HINT,
} from '../../llm/profile/templates'

/** 中文汉字、中日韩标点与全角标点 */
export const CJK_PATTERN = /[⺀-〿一-鿿＀-￯]/

/**
 * 去掉代码里的注释，保留字符串字面量原样。
 * 注释是给开发者看的说明文字，不属于提示词文案，守卫不该误伤注释。
 */
export function stripComments(code: string): string {
  let out = ''
  let i = 0
  while (i < code.length) {
    const ch = code[i]
    const next = code[i + 1]
    // 块注释
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2)
      i = end === -1 ? code.length : end + 2
      continue
    }
    // 行注释
    if (ch === '/' && next === '/') {
      const end = code.indexOf('\n', i)
      i = end === -1 ? code.length : end
      continue
    }
    // 字符串字面量：原样保留
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      out += ch
      i += 1
      while (i < code.length) {
        out += code[i]
        if (code[i] === '\\') {
          out += code[i + 1] ?? ''
          i += 2
          continue
        }
        if (code[i] === quote) {
          i += 1
          break
        }
        i += 1
      }
      continue
    }
    out += ch
    i += 1
  }
  return out
}

/** 取出去注释后的代码里的全部字符串字面量 */
export function stringLiterals(code: string): string[] {
  const literals: string[] = []
  let i = 0
  while (i < code.length) {
    const ch = code[i]
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      let value = ''
      i += 1
      while (i < code.length) {
        if (code[i] === '\\') {
          value += code[i + 1] ?? ''
          i += 2
          continue
        }
        if (code[i] === quote) {
          i += 1
          break
        }
        value += code[i]
        i += 1
      }
      literals.push(value)
      continue
    }
    i += 1
  }
  return literals
}

/** 数据文件里的全部内容字面量：prompts.ts 里一个都不许出现 */
export function contentLiterals(): string[] {
  return [
    PROMPT_ROLE,
    PROMPT_OUTPUT_FORMAT,
    PROMPT_GROUP_HEADING_TEMPLATE,
    PROMPT_SECTION_LINE_TEMPLATE,
    PROMPT_OUTPUT_HEADING,
    PROMPT_SECTION_ORDER_HINT,
    PROMPT_OUTPUT_BLOCK_TEMPLATE,
    PROFILE_REQUEST_INSTRUCTION,
    FOLLOWUP_CONTEXT_INSTRUCTION,
    PROFILE_DRAFT_LABEL,
    ...PROFILE_RULE_GROUPS.flatMap((group) => group.items),
    ...PROFILE_SECTIONS.map((section) => section.title),
    ...PROFILE_SECTIONS.map((section) => section.guide),
  ]
}

/**
 * 提示词文案守卫：返回源码里出现的提示词文案字面量。
 * 判定范围是去注释后的代码，只看字符串字面量，注释不算。
 */
export function findPromptCopyViolations(source: string): string[] {
  const code = stripComments(source)
  const violations: string[] = []
  for (const literal of stringLiterals(code)) {
    if (CJK_PATTERN.test(literal)) violations.push(literal)
  }
  for (const literal of contentLiterals()) {
    if (code.includes(literal)) violations.push(literal)
  }
  return violations
}
