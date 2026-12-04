import { ANIMAL, ANIMAL_SOURCE } from './animal'
import { BODY, BODY_SOURCE } from './body'
import { COLOR, COLOR_SOURCE } from './color'
import { DIRECTION_EARLIER, DIRECTION_EARLIER_SOURCE, DIRECTION_LATER, DIRECTION_LATER_SOURCE } from './direction'
import { ELEMENT, ELEMENT_SOURCE } from './element'
import { FAMILY, FAMILY_SOURCE } from './family'
import { PLANT, PLANT_SOURCE } from './plant'
import { QUOTES } from './quotes'
import { SEASON, SEASON_SOURCE } from './season'
import { VIRTUE, VIRTUE_SOURCE } from './virtue'
import type { GuaXiang, Source, XiangField, WuxingField } from './types'

export type { GuaXiang, Source, XiangField, WuxingField } from './types'

function field(value: string, source: Source): XiangField {
  return { value, source }
}

function buildGuaXiang(n: number): GuaXiang {
  const colorValue = COLOR[n]
  return {
    virtue: field(VIRTUE[n], VIRTUE_SOURCE),
    element: { value: ELEMENT[n], source: ELEMENT_SOURCE } satisfies WuxingField,
    directionLater: field(DIRECTION_LATER[n], DIRECTION_LATER_SOURCE),
    directionEarlier: field(DIRECTION_EARLIER[n], DIRECTION_EARLIER_SOURCE),
    family: field(FAMILY[n], FAMILY_SOURCE),
    body: field(BODY[n], BODY_SOURCE),
    animal: field(ANIMAL[n], ANIMAL_SOURCE),
    plant: field(PLANT[n], PLANT_SOURCE),
    season: field(SEASON[n], SEASON_SOURCE),
    color: colorValue === null ? null : field(colorValue, COLOR_SOURCE),
    quotes: [...QUOTES[n]],
  }
}

/**
 * 《说卦传》取象总表。内容分文件维护，这里只做组装：
 * 卦德在 virtue.ts、五行在 element.ts、方位在 direction.ts，以此类推。
 */
export const XIANG: Record<number, GuaXiang> = Object.freeze({
  1: buildGuaXiang(1),
  2: buildGuaXiang(2),
  3: buildGuaXiang(3),
  4: buildGuaXiang(4),
  5: buildGuaXiang(5),
  6: buildGuaXiang(6),
  7: buildGuaXiang(7),
  8: buildGuaXiang(8),
})

export function getXiang(n: number): GuaXiang {
  const x = XIANG[n]
  if (!x) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return x
}
