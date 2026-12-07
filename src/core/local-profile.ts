import type { Hexagram } from './hexagrams'
import { LOCAL_PROFILE_CONTENT, LOCAL_PROFILE_FALLBACK, type LocalProfileVirtue } from './local-profile-content'
import type { GuaXiang } from './xiang/types'

export interface LocalProfileInput {
  innateXiang: GuaXiang
  acquiredXiang: GuaXiang
  hexagram: Hexagram
}

function isLocalProfileVirtue(value: string): value is LocalProfileVirtue {
  return value === '健' || value === '悦' || value === '丽' || value === '动' || value === '入' || value === '陷' || value === '止' || value === '顺'
}

function localProfileCopy(virtue: string) {
  return isLocalProfileVirtue(virtue) ? LOCAL_PROFILE_CONTENT[virtue] : LOCAL_PROFILE_FALLBACK
}

export function buildLocalProfile(input: LocalProfileInput): string {
  const innateCopy = localProfileCopy(input.innateXiang.virtue.value)
  const acquiredCopy = localProfileCopy(input.acquiredXiang.virtue.value)
  const sections = [
    `## 性格倾向\n${innateCopy.personality}`,
    `## 兴趣与偏好\n${acquiredCopy.interests}`,
    `## 综合提示\n组合卦为${input.hexagram.name}，其现代意象是：${input.hexagram.modern}。\n以上内容仅供自我观察参考，不构成诊断或确定判断。`,
  ]
  return sections.join('\n\n')
}
