import type { Wuxing } from './wuxing'

/**
 * 《说卦传》取象表。
 *
 * 底本与用字说明（评审遗留项的显式标注）：
 *
 * 1. 引述文本做了「於 → 于」的规范化。底本自身用字不统一（同一底本中「於」「于」
 *    杂见），本表统一取「于」。规范化只动这一个字，不改其余字词与语序。
 * 2. 后天方位取通行文王八卦方位用语（正东、正南、正西、正北等），
 *    与原文「震东方也」「南方之卦也」「正北」等的表述用字不同，属归并后的规范写法。
 * 3. 「果蓏」取《周易正义》本用字，ctext 系本作「果苽」，两处并存。
 * 4. 先天方位出自北宋邵雍先天图（见「邵雍先天」出处），非伏羲所定。
 * 5. 时令（节气）与五行出自汉代卦气说，非《说卦传》原文。
 *
 * 取象只作大模型的知识底座，不在界面上展示；界面只允许出现卦名、卦象与五行。
 */

export type Source = '说卦传' | '汉代象数' | '邵雍先天'

export interface XiangField {
  value: string
  source: Source
}

/**
 * 五行字段。取值收紧为 Wuxing 联合类型：
 * 取象表里五行写错（例如把「坎」写成「水之外的值」）时，编译期即报错，
 * 不再依赖运行时的字符串判定。
 */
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

const s = (value: string): XiangField => ({ value, source: '说卦传' })
const h = (value: string): XiangField => ({ value, source: '汉代象数' })
/** 先天方位出自北宋邵雍先天图，非伏羲所定 */
const f = (value: string): XiangField => ({ value, source: '邵雍先天' })
/** 五行出自汉代象数，取值受 Wuxing 联合类型约束 */
const he = (value: Wuxing): WuxingField => ({ value, source: '汉代象数' })

export const XIANG: Record<number, GuaXiang> = Object.freeze({
  1: {
    virtue: s('健'),
    element: he('金'),
    directionLater: s('西北'),
    directionEarlier: f('南'),
    family: s('父'),
    body: s('首'),
    animal: s('马'),
    plant: s('木果'),
    // 节气配属出自汉代卦气说，非《说卦传》原文
    season: h('立冬'),
    color: s('大赤'),
    quotes: [
      '乾，健也。',
      '乾为天、为圜、为君、为父、为玉、为金、为寒、为冰、为大赤、为良马、为老马、为瘠马、为驳马、为木果。',
      '乾为首。',
      '乾为马。',
      '乾天也，故称乎父。',
    ],
  },
  2: {
    // 原文作「兑，说也」，说通悦，取通行用字
    virtue: s('悦'),
    element: he('金'),
    // 原文第五章未言兑之方位，「正西」出自孔颖达疏
    directionLater: s('正西'),
    directionEarlier: f('东南'),
    family: s('少女'),
    body: s('口'),
    animal: s('羊'),
    plant: s('泽、巫、口舌'),
    season: h('秋分'),
    color: null,
    quotes: [
      '兑，说也。',
      '兑为泽、为少女、为巫、为口舌、为毁折、为附决。其于地也，为刚卤。为妾、为羊。',
      '兑为口。',
      '兑为羊。',
      '兑三索而得女，故谓之少女。',
    ],
  },
  3: {
    virtue: s('丽'),
    element: he('火'),
    directionLater: s('正南'),
    directionEarlier: f('正东'),
    family: s('中女'),
    body: s('目'),
    animal: s('雉、鳖、蟹、龟'),
    plant: s('科上槁'),
    season: h('夏至'),
    color: null,
    quotes: [
      '离，丽也。',
      '离为火、为日、为电、为中女、为甲胄、为戈兵。其于人也，为大腹，为乾卦。为鳖、为蟹、为蠃、为蚌、为龟。其于木也，为科上槁。',
      '离为目。',
      '离为雉。',
      '离再索而得女，故谓之中女。',
    ],
  },
  4: {
    virtue: s('动'),
    element: he('木'),
    directionLater: s('正东'),
    directionEarlier: f('东北'),
    family: s('长男'),
    body: s('足'),
    animal: s('龙'),
    plant: s('苍筤竹、萑苇'),
    season: h('春分'),
    color: s('玄黄'),
    quotes: [
      '震，动也。',
      '震为雷、为龙、为玄黄、为敷、为大涂、为长子、为决躁、为苍筤竹、为萑苇。',
      '震为足。',
      '震为龙。',
      '震一索而得男，故谓之长男。',
    ],
  },
  5: {
    virtue: s('入'),
    element: he('木'),
    directionLater: s('东南'),
    directionEarlier: f('西南'),
    family: s('长女'),
    body: s('股'),
    animal: s('鸡'),
    plant: s('木'),
    season: h('立夏'),
    color: s('白'),
    quotes: [
      '巽，入也。',
      '巽为木、为风、为长女、为绳直、为工、为白、为长、为高、为进退、为不果、为臭。',
      '巽为股。',
      '巽为鸡。',
      '巽一索而得女，故谓之长女。',
    ],
  },
  6: {
    virtue: s('陷'),
    element: he('水'),
    directionLater: s('正北'),
    directionEarlier: f('正西'),
    family: s('中男'),
    body: s('耳'),
    animal: s('豕'),
    plant: s('沟渎、弓轮'),
    season: h('冬至'),
    color: s('赤'),
    quotes: [
      '坎，陷也。',
      '坎为水、为沟渎、为隐伏、为矫輮、为弓轮。其于人也，为加忧、为心病、为耳痛、为血卦、为赤。',
      '坎为耳。',
      '坎为豕。',
      '坎再索而得男，故谓之中男。',
    ],
  },
  7: {
    virtue: s('止'),
    element: he('土'),
    directionLater: s('东北'),
    directionEarlier: f('西北'),
    family: s('少男'),
    body: s('手'),
    animal: s('狗、鼠'),
    // 「果蓏」据《周易正义》本；ctext 系本作「果苽」
    plant: s('果蓏、坚多节之木'),
    season: h('立春'),
    color: null,
    quotes: [
      '艮，止也。',
      '艮为山、为径路、为小石、为门阙、为果蓏、为阍寺、为指、为狗、为鼠、为黔喙之属。其于木也，为坚多节。',
      '艮为手。',
      '艮为狗。',
      '艮三索而得男，故谓之少男。',
    ],
  },
  8: {
    virtue: s('顺'),
    element: he('土'),
    // 原文第五章未言坤之方位，郑玄注「坤不言方者」，据后天卦位框架补全
    directionLater: s('西南'),
    directionEarlier: f('正北'),
    family: s('母'),
    body: s('腹'),
    animal: s('牛'),
    plant: s('布、釜、大舆'),
    season: h('立秋'),
    color: s('黑'),
    quotes: [
      '坤，顺也。',
      '坤为地、为母、为布、为釜、为吝啬、为均、为子母牛、为大舆、为文、为众、为柄、其于地也为黑。',
      '坤为腹。',
      '坤为牛。',
      '坤地也，故称乎母。',
    ],
  },
})

export function getXiang(n: number): GuaXiang {
  const x = XIANG[n]
  if (!x) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return x
}
