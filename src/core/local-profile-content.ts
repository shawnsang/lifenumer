export type LocalProfileVirtue = '健' | '悦' | '丽' | '动' | '入' | '陷' | '止' | '顺'

export interface LocalProfileCopy {
  readonly personality: string
  readonly interests: string
}

export const LOCAL_PROFILE_CONTENT: Readonly<Record<LocalProfileVirtue, LocalProfileCopy>> =
  Object.freeze({
    健: {
      personality: '你可能比较愿意主动承担并推动事情；节奏过快时，给自己留一点协商和调整空间或许更舒服。',
      interests: '你可能更喜欢能亲自参与、逐步看到进展，或带有适度挑战的活动。',
    },
    悦: {
      personality: '你可能比较容易从交流与分享中获得动力；遇到不同意见时，也可以给自己的真实想法留位置。',
      interests: '你可能对轻松互动、分享体验或与人一起完成的活动更感兴趣。',
    },
    丽: {
      personality: '你可能重视观察与表达，也较在意呈现是否清晰；允许自己先完成再完善，也许会更轻松。',
      interests: '你可能喜欢审美、表达、整理信息或需要细致观察的活动。',
    },
    动: {
      personality: '你可能倾向先尝试、再边做边调整；开始前稍作规划，也许能让行动更有节奏。',
      interests: '你可能对变化较多、能动手尝试或需要及时回应的活动感兴趣。',
    },
    入: {
      personality: '你可能善于观察环境并逐步适应；需要决定方向时，把优先顺序列清楚或许更省力。',
      interests: '你可能喜欢深入了解、持续学习、反复打磨或观察细节的活动。',
    },
    陷: {
      personality: '面对复杂情形时，你可能倾向先观察、评估再行动；如果顾虑变多，也可以尝试把问题拆小。',
      interests: '你可能会被探索、解题、安静专注或需要耐心的活动吸引。',
    },
    止: {
      personality: '你可能较重视边界与节奏，擅长在合适时停下来；也可以留意别把暂缓变成一直搁置。',
      interests: '你可能喜欢安静、专注、分阶段完成或需要稳定节奏的活动。',
    },
    顺: {
      personality: '你可能愿意配合环境、支持他人并稳步推进；照顾自己的需求也同样重要。',
      interests: '你可能偏好协作、整理、照料或能逐步积累成果的活动。',
    },
  })

export const LOCAL_PROFILE_FALLBACK: LocalProfileCopy = {
  personality: '每个人都有不同的性格节奏；你可以结合自身经历，看看哪些描述对自己有参考价值。',
  interests: '兴趣会随经历变化；不妨从让自己感到好奇或投入的事情开始探索。',
}
