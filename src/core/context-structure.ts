/**
 * 送给模型的上下文小节标题。六个小节按此顺序拼成一段文本，
 * 改标题或加小节只改这里。
 *
 * 不含体用关系：体用取自动爻变卦，生命数字只出先天、后天两卦，没有变卦。
 */
export const CONTEXT_SECTION = {
  basic: '基本事实',
  derivation: '推演',
  innate: '先天卦',
  acquired: '后天卦',
  combined: '组合卦',
  quotes: '取象原文',
} as const
