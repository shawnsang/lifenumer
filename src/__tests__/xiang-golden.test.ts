import { describe, it, expect } from 'vitest'
import { getXiang } from '../core/xiang'

/**
 * 内容金标准：把 8 卦 × (10 个维度取值 + quotes 全文) 写成期望值断言。
 * 目的：现有测试只用子串匹配，改错长引述里的一个字也不会失败；
 * 这里一次锁死内容层，任何取值或引述文本的改动都必须显式更新本文件。
 *
 * 约定：只断言 value 与 quotes，不断言 source（出处标签可随学术裁决调整）。
 */
interface GoldenGua {
  virtue: string
  element: string
  directionLater: string
  directionEarlier: string
  family: string
  body: string
  animal: string
  plant: string
  season: string
  color: string | null
  quotes: string[]
}

const GOLDEN: Record<number, GoldenGua> = {
  1: {
    virtue: '健',
    element: '金',
    directionLater: '西北',
    directionEarlier: '南',
    family: '父',
    body: '首',
    animal: '马',
    plant: '木果',
    season: '立冬',
    color: '大赤',
    quotes: [
      '乾，健也。',
      '乾为天、为圜、为君、为父、为玉、为金、为寒、为冰、为大赤、为良马、为老马、为瘠马、为驳马、为木果。',
      '乾为首。',
      '乾为马。',
      '乾天也，故称乎父。',
    ],
  },
  2: {
    virtue: '悦',
    element: '金',
    directionLater: '正西',
    directionEarlier: '东南',
    family: '少女',
    body: '口',
    animal: '羊',
    plant: '泽、巫、口舌',
    season: '秋分',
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
    virtue: '丽',
    element: '火',
    directionLater: '正南',
    directionEarlier: '正东',
    family: '中女',
    body: '目',
    animal: '雉、鳖、蟹、龟',
    plant: '科上槁',
    season: '夏至',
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
    virtue: '动',
    element: '木',
    directionLater: '正东',
    directionEarlier: '东北',
    family: '长男',
    body: '足',
    animal: '龙',
    plant: '苍筤竹、萑苇',
    season: '春分',
    color: '玄黄',
    quotes: [
      '震，动也。',
      '震为雷、为龙、为玄黄、为敷、为大涂、为长子、为决躁、为苍筤竹、为萑苇。',
      '震为足。',
      '震为龙。',
      '震一索而得男，故谓之长男。',
    ],
  },
  5: {
    virtue: '入',
    element: '木',
    directionLater: '东南',
    directionEarlier: '西南',
    family: '长女',
    body: '股',
    animal: '鸡',
    plant: '木',
    season: '立夏',
    color: '白',
    quotes: [
      '巽，入也。',
      '巽为木、为风、为长女、为绳直、为工、为白、为长、为高、为进退、为不果、为臭。',
      '巽为股。',
      '巽为鸡。',
      '巽一索而得女，故谓之长女。',
    ],
  },
  6: {
    virtue: '陷',
    element: '水',
    directionLater: '正北',
    directionEarlier: '正西',
    family: '中男',
    body: '耳',
    animal: '豕',
    plant: '沟渎、弓轮',
    season: '冬至',
    color: '赤',
    quotes: [
      '坎，陷也。',
      '坎为水、为沟渎、为隐伏、为矫輮、为弓轮。其于人也，为加忧、为心病、为耳痛、为血卦、为赤。',
      '坎为耳。',
      '坎为豕。',
      '坎再索而得男，故谓之中男。',
    ],
  },
  7: {
    virtue: '止',
    element: '土',
    directionLater: '东北',
    directionEarlier: '西北',
    family: '少男',
    body: '手',
    animal: '狗、鼠',
    plant: '果蓏、坚多节之木',
    season: '立春',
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
    virtue: '顺',
    element: '土',
    directionLater: '西南',
    directionEarlier: '正北',
    family: '母',
    body: '腹',
    animal: '牛',
    plant: '布、釜、大舆',
    season: '立秋',
    color: '黑',
    quotes: [
      '坤，顺也。',
      '坤为地、为母、为布、为釜、为吝啬、为均、为子母牛、为大舆、为文、为众、为柄、其于地也为黑。',
      '坤为腹。',
      '坤为牛。',
      '坤地也，故称乎母。',
    ],
  },
}

const KEYS = [
  'virtue',
  'element',
  'directionLater',
  'directionEarlier',
  'family',
  'body',
  'animal',
  'plant',
  'season',
] as const

describe('XIANG 内容金标准', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    it(`第 ${n} 卦的十个维度与引述全文与基线一致`, () => {
      const g = GOLDEN[n]
      const x = getXiang(n)
      for (const key of KEYS) {
        expect(x[key].value, `${n} 的 ${key} 取值变了`).toBe(g[key])
      }
      expect(x.color?.value ?? null, `${n} 的 color 取值变了`).toBe(g.color)
      expect(x.quotes, `${n} 的引述全文变了`).toEqual(g.quotes)
    })
  }

  it('金标准覆盖全部 8 卦，无遗漏', () => {
    expect(Object.keys(GOLDEN).map(Number).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ])
  })
})
