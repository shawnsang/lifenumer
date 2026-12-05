import { describe, it, expect } from 'vitest'
import { HEXAGRAMS, getHexagram, getHexagramByCombined } from '../core/hexagrams'

const MATRIX: Record<number, string[]> = {
  1: ['乾为天', '天泽履', '天火同人', '天雷无妄', '天风姤', '天水讼', '天山遁', '天地否'],
  2: ['泽天夬', '兑为泽', '泽火革', '泽雷随', '泽风大过', '泽水困', '泽山咸', '泽地萃'],
  3: ['火天大有', '火泽睽', '离为火', '火雷噬嗑', '火风鼎', '火水未济', '火山旅', '火地晋'],
  4: ['雷天大壮', '雷泽归妹', '雷火丰', '震为雷', '雷风恒', '雷水解', '雷山小过', '雷地豫'],
  5: ['风天小畜', '风泽中孚', '风火家人', '风雷益', '巽为风', '风水涣', '风山渐', '风地观'],
  6: ['水天需', '水泽节', '水火既济', '水雷屯', '水风井', '坎为水', '水山蹇', '水地比'],
  7: ['山天大畜', '山泽损', '山火贲', '山雷颐', '山风蛊', '山水蒙', '艮为山', '山地剥'],
  8: ['地天泰', '地泽临', '地火明夷', '地雷复', '地风升', '地水师', '地山谦', '坤为地'],
}

describe('HEXAGRAMS', () => {
  it('共 64 卦，无重复键', () => {
    expect(Object.keys(HEXAGRAMS)).toHaveLength(64)
  })

  it('键集合恰为 8×8 全部上下卦组合', () => {
    const expected: string[] = []
    for (let upper = 1; upper <= 8; upper++) {
      for (let lower = 1; lower <= 8; lower++) expected.push(`${upper}${lower}`)
    }
    expect(Object.keys(HEXAGRAMS).sort()).toEqual(expected.sort())
  })

  it('卦名与八八矩阵逐一相符', () => {
    for (let upper = 1; upper <= 8; upper++) {
      for (let lower = 1; lower <= 8; lower++) {
        const h = getHexagram(upper, lower)
        expect(h.name, `上${upper}下${lower}`).toBe(MATRIX[upper][lower - 1])
        expect(h.upper).toBe(upper)
        expect(h.lower).toBe(lower)
        expect(h.key).toBe(`${upper}${lower}`)
      }
    }
  })

  it('每卦卦辞、大象传、现代意象齐全', () => {
    for (const h of Object.values(HEXAGRAMS)) {
      expect(h.judgment.length, `${h.name} 缺卦辞`).toBeGreaterThan(0)
      expect(h.image.length, `${h.name} 缺大象传`).toBeGreaterThan(0)
      expect(h.modern.length, `${h.name} 缺现代意象`).toBeGreaterThan(0)
    }
  })

  // 只锁 judgment 与 image（原文，核校过）；modern 未来可能调整，不锁。
  // 改动任一卦的卦辞或大象传任一字（含标点）此用例即红。
  it('卦辞与大象传内容快照', () => {
    const actual = Object.fromEntries(
      Object.keys(HEXAGRAMS)
        .sort()
        .map((k) => {
          const h = HEXAGRAMS[k]
          return [k, { name: h.name, judgment: h.judgment, image: h.image }]
        }),
    )
    expect(actual).toMatchInlineSnapshot(`
      {
        "11": {
          "image": "天行健，君子以自强不息。",
          "judgment": "元亨，利贞。",
          "name": "乾为天",
        },
        "12": {
          "image": "上天下泽，履；君子以辨上下，定民志。",
          "judgment": "履虎尾，不咥人，亨。",
          "name": "天泽履",
        },
        "13": {
          "image": "天与火，同人；君子以类族辨物。",
          "judgment": "同人于野，亨。利涉大川，利君子贞。",
          "name": "天火同人",
        },
        "14": {
          "image": "天下雷行，物与无妄；先王以茂对时，育万物。",
          "judgment": "元亨，利贞。其匪正有眚，不利有攸往。",
          "name": "天雷无妄",
        },
        "15": {
          "image": "天下有风，姤；后以施命诰四方。",
          "judgment": "女壮，勿用取女。",
          "name": "天风姤",
        },
        "16": {
          "image": "天与水违行，讼；君子以作事谋始。",
          "judgment": "有孚，窒惕，中吉，终凶。利见大人，不利涉大川。",
          "name": "天水讼",
        },
        "17": {
          "image": "天下有山，遁；君子以远小人，不恶而严。",
          "judgment": "亨，小利贞。",
          "name": "天山遁",
        },
        "18": {
          "image": "天地不交，否；君子以俭德辟难，不可荣以禄。",
          "judgment": "否之匪人，不利君子贞，大往小来。",
          "name": "天地否",
        },
        "21": {
          "image": "泽上于天，夬；君子以施禄及下，居德则忌。",
          "judgment": "扬于王庭，孚号，有厉，告自邑，不利即戎，利有攸往。",
          "name": "泽天夬",
        },
        "22": {
          "image": "丽泽，兑；君子以朋友讲习。",
          "judgment": "亨，利贞。",
          "name": "兑为泽",
        },
        "23": {
          "image": "泽中有火，革；君子以治历明时。",
          "judgment": "巳日乃孚，元亨利贞，悔亡。",
          "name": "泽火革",
        },
        "24": {
          "image": "泽中有雷，随；君子以向晦入宴息。",
          "judgment": "元亨利贞，无咎。",
          "name": "泽雷随",
        },
        "25": {
          "image": "泽灭木，大过；君子以独立不惧，遁世无闷。",
          "judgment": "栋桡，利有攸往，亨。",
          "name": "泽风大过",
        },
        "26": {
          "image": "泽无水，困；君子以致命遂志。",
          "judgment": "亨，贞，大人吉，无咎，有言不信。",
          "name": "泽水困",
        },
        "27": {
          "image": "山上有泽，咸；君子以虚受人。",
          "judgment": "亨，利贞，取女吉。",
          "name": "泽山咸",
        },
        "28": {
          "image": "泽上于地，萃；君子以除戎器，戒不虞。",
          "judgment": "亨。王假有庙。利见大人，亨，利贞。用大牲，吉。利有攸往。",
          "name": "泽地萃",
        },
        "31": {
          "image": "火在天上，大有；君子以遏恶扬善，顺天休命。",
          "judgment": "元亨。",
          "name": "火天大有",
        },
        "32": {
          "image": "上火下泽，睽；君子以同而异。",
          "judgment": "小事吉。",
          "name": "火泽睽",
        },
        "33": {
          "image": "明两作，离；大人以继明照于四方。",
          "judgment": "利贞，亨。畜牝牛，吉。",
          "name": "离为火",
        },
        "34": {
          "image": "雷电，噬嗑；先王以明罚敕法。",
          "judgment": "亨。利用狱。",
          "name": "火雷噬嗑",
        },
        "35": {
          "image": "木上有火，鼎；君子以正位凝命。",
          "judgment": "元吉，亨。",
          "name": "火风鼎",
        },
        "36": {
          "image": "火在水上，未济；君子以慎辨物居方。",
          "judgment": "亨。小狐汔济，濡其尾，无攸利。",
          "name": "火水未济",
        },
        "37": {
          "image": "山上有火，旅；君子以明慎用刑，而不留狱。",
          "judgment": "小亨，旅贞吉。",
          "name": "火山旅",
        },
        "38": {
          "image": "明出地上，晋；君子以自昭明德。",
          "judgment": "康侯用锡马蕃庶，昼日三接。",
          "name": "火地晋",
        },
        "41": {
          "image": "雷在天上，大壮；君子以非礼弗履。",
          "judgment": "利贞。",
          "name": "雷天大壮",
        },
        "42": {
          "image": "泽上有雷，归妹；君子以永终知敝。",
          "judgment": "征凶，无攸利。",
          "name": "雷泽归妹",
        },
        "43": {
          "image": "雷电皆至，丰；君子以折狱致刑。",
          "judgment": "亨。王假之，勿忧，宜日中。",
          "name": "雷火丰",
        },
        "44": {
          "image": "洊雷，震；君子以恐惧修省。",
          "judgment": "亨。震来虩虩，笑言哑哑。震惊百里，不丧匕鬯。",
          "name": "震为雷",
        },
        "45": {
          "image": "雷风，恒；君子以立不易方。",
          "judgment": "亨，无咎，利贞，利有攸往。",
          "name": "雷风恒",
        },
        "46": {
          "image": "雷雨作，解；君子以赦过宥罪。",
          "judgment": "利西南，无所往，其来复吉。有攸往，夙吉。",
          "name": "雷水解",
        },
        "47": {
          "image": "山上有雷，小过；君子以行过乎恭，丧过乎哀，用过乎俭。",
          "judgment": "亨，利贞，可小事，不可大事。飞鸟遗之音，不宜上，宜下，大吉。",
          "name": "雷山小过",
        },
        "48": {
          "image": "雷出地奋，豫；先王以作乐崇德，殷荐之上帝，以配祖考。",
          "judgment": "利建侯行师。",
          "name": "雷地豫",
        },
        "51": {
          "image": "风行天上，小畜；君子以懿文德。",
          "judgment": "亨。密云不雨，自我西郊。",
          "name": "风天小畜",
        },
        "52": {
          "image": "泽上有风，中孚；君子以议狱缓死。",
          "judgment": "豚鱼吉，利涉大川，利贞。",
          "name": "风泽中孚",
        },
        "53": {
          "image": "风自火出，家人；君子以言有物，而行有恒。",
          "judgment": "利女贞。",
          "name": "风火家人",
        },
        "54": {
          "image": "风雷，益；君子以见善则迁，有过则改。",
          "judgment": "利有攸往，利涉大川。",
          "name": "风雷益",
        },
        "55": {
          "image": "随风，巽；君子以申命行事。",
          "judgment": "小亨，利有攸往，利见大人。",
          "name": "巽为风",
        },
        "56": {
          "image": "风行水上，涣；先王以享于帝立庙。",
          "judgment": "亨。王假有庙，利涉大川，利贞。",
          "name": "风水涣",
        },
        "57": {
          "image": "山上有木，渐；君子以居贤德善俗。",
          "judgment": "女归吉，利贞。",
          "name": "风山渐",
        },
        "58": {
          "image": "风行地上，观；先王以省方，观民设教。",
          "judgment": "盥而不荐，有孚颙若。",
          "name": "风地观",
        },
        "61": {
          "image": "云上于天，需；君子以饮食宴乐。",
          "judgment": "有孚，光亨，贞吉。利涉大川。",
          "name": "水天需",
        },
        "62": {
          "image": "泽上有水，节；君子以制数度，议德行。",
          "judgment": "亨。苦节不可贞。",
          "name": "水泽节",
        },
        "63": {
          "image": "水在火上，既济；君子以思患而豫防之。",
          "judgment": "亨小，利贞，初吉终乱。",
          "name": "水火既济",
        },
        "64": {
          "image": "云雷，屯；君子以经纶。",
          "judgment": "元亨利贞，勿用有攸往，利建侯。",
          "name": "水雷屯",
        },
        "65": {
          "image": "木上有水，井；君子以劳民劝相。",
          "judgment": "改邑不改井，无丧无得，往来井井。汔至，亦未繘井，羸其瓶，凶。",
          "name": "水风井",
        },
        "66": {
          "image": "水洊至，习坎；君子以常德行，习教事。",
          "judgment": "有孚，维心亨，行有尚。",
          "name": "坎为水",
        },
        "67": {
          "image": "山上有水，蹇；君子以反身修德。",
          "judgment": "利西南，不利东北；利见大人，贞吉。",
          "name": "水山蹇",
        },
        "68": {
          "image": "地上有水，比；先王以建万国，亲诸侯。",
          "judgment": "吉。原筮元永贞，无咎。不宁方来，后夫凶。",
          "name": "水地比",
        },
        "71": {
          "image": "天在山中，大畜；君子以多识前言往行，以畜其德。",
          "judgment": "利贞，不家食吉，利涉大川。",
          "name": "山天大畜",
        },
        "72": {
          "image": "山下有泽，损；君子以惩忿窒欲。",
          "judgment": "有孚，元吉，无咎，可贞，利有攸往。曷之用？二簋可用享。",
          "name": "山泽损",
        },
        "73": {
          "image": "山下有火，贲；君子以明庶政，无敢折狱。",
          "judgment": "亨。小利有攸往。",
          "name": "山火贲",
        },
        "74": {
          "image": "山下有雷，颐；君子以慎言语，节饮食。",
          "judgment": "贞吉。观颐，自求口实。",
          "name": "山雷颐",
        },
        "75": {
          "image": "山下有风，蛊；君子以振民育德。",
          "judgment": "元亨，利涉大川。先甲三日，后甲三日。",
          "name": "山风蛊",
        },
        "76": {
          "image": "山下出泉，蒙；君子以果行育德。",
          "judgment": "亨。匪我求童蒙，童蒙求我。初筮告，再三渎，渎则不告。利贞。",
          "name": "山水蒙",
        },
        "77": {
          "image": "兼山，艮；君子以思不出其位。",
          "judgment": "艮其背，不获其身，行其庭，不见其人，无咎。",
          "name": "艮为山",
        },
        "78": {
          "image": "山附于地，剥；上以厚下安宅。",
          "judgment": "不利有攸往。",
          "name": "山地剥",
        },
        "81": {
          "image": "天地交，泰；后以财成天地之道，辅相天地之宜，以左右民。",
          "judgment": "小往大来，吉亨。",
          "name": "地天泰",
        },
        "82": {
          "image": "泽上有地，临；君子以教思无穷，容保民无疆。",
          "judgment": "元亨利贞。至于八月有凶。",
          "name": "地泽临",
        },
        "83": {
          "image": "明入地中，明夷；君子以莅众，用晦而明。",
          "judgment": "利艰贞。",
          "name": "地火明夷",
        },
        "84": {
          "image": "雷在地中，复；先王以至日闭关，商旅不行，后不省方。",
          "judgment": "亨。出入无疾，朋来无咎。反复其道，七日来复，利有攸往。",
          "name": "地雷复",
        },
        "85": {
          "image": "地中生木，升；君子以顺德，积小以高大。",
          "judgment": "元亨，用见大人，勿恤，南征吉。",
          "name": "地风升",
        },
        "86": {
          "image": "地中有水，师；君子以容民畜众。",
          "judgment": "贞，丈人吉，无咎。",
          "name": "地水师",
        },
        "87": {
          "image": "地中有山，谦；君子以裒多益寡，称物平施。",
          "judgment": "亨，君子有终。",
          "name": "地山谦",
        },
        "88": {
          "image": "地势坤，君子以厚德载物。",
          "judgment": "元亨，利牝马之贞。君子有攸往，先迷后得主，利。西南得朋，东北丧朋。安贞吉。",
          "name": "坤为地",
        },
      }
    `)
  })

  it('卦名唯一', () => {
    const names = Object.values(HEXAGRAMS).map((h) => h.name)
    expect(new Set(names).size).toBe(64)
  })

  it('越界取卦抛错', () => {
    expect(() => getHexagram(0, 1)).toThrow()
    expect(() => getHexagram(1, 9)).toThrow()
  })
})

describe('getHexagramByCombined', () => {
  it('组合数 51 → 先天 5 作上卦、后天 1 作下卦 → 风天小畜', () => {
    const h = getHexagramByCombined('51')
    expect(h.name).toBe('风天小畜')
    expect(h.upper).toBe(5)
    expect(h.lower).toBe(1)
  })

  it('组合数 15 → 先天 1 作上卦、后天 5 作下卦 → 天风姤', () => {
    const h = getHexagramByCombined('15')
    expect(h.name).toBe('天风姤')
    expect(h.upper).toBe(1)
    expect(h.lower).toBe(5)
  })

  it('组合数 63 → 先天 6 作上卦、后天 3 作下卦 → 水火既济', () => {
    const h = getHexagramByCombined('63')
    expect(h.name).toBe('水火既济')
    expect(h.upper).toBe(6)
    expect(h.lower).toBe(3)
  })

  it('组合数 54 → 先天 5 上、后天 4 下 → 风雷益', () => {
    const h = getHexagramByCombined('54')
    expect(h.name).toBe('风雷益')
    expect(h.upper).toBe(5)
    expect(h.lower).toBe(4)
  })

  it('组合数 18 → 天地否；81 → 地天泰', () => {
    expect(getHexagramByCombined('18').name).toBe('天地否')
    expect(getHexagramByCombined('81').name).toBe('地天泰')
  })

  it('全部 64 个两位组合都取到与矩阵相符的卦', () => {
    for (let innate = 1; innate <= 8; innate++) {
      for (let acquired = 1; acquired <= 8; acquired++) {
        const h = getHexagramByCombined(`${innate}${acquired}`)
        expect(h.upper, `组合 ${innate}${acquired} 的上卦`).toBe(innate)
        expect(h.lower, `组合 ${innate}${acquired} 的下卦`).toBe(acquired)
        expect(h.name, `组合 ${innate}${acquired}`).toBe(MATRIX[innate][acquired - 1])
      }
    }
  })

  it('非法组合数抛错', () => {
    expect(() => getHexagramByCombined('9')).toThrow()
    expect(() => getHexagramByCombined('63x')).toThrow()
  })

  // 正则 test 会隐式字符串化，不加 typeof 前置判断时数字 63 会通过校验
  it('非字符串输入抛错（数字 63 不得被隐式字符串化放行）', () => {
    expect(() => getHexagramByCombined(63 as unknown as string)).toThrow()
    expect(() => getHexagramByCombined(null as unknown as string)).toThrow()
    expect(() => getHexagramByCombined(undefined as unknown as string)).toThrow()
  })
})
