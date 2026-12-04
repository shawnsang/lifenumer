import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const PLANT_SOURCE: Source = SOURCE_SHUO_GUA

/** 植物与物：「果蓏」据《周易正义》本，ctext 系本作「果苽」 */
export const PLANT: Record<number, string> = Object.freeze({
  1: '木果',
  2: '泽、巫、口舌',
  3: '科上槁',
  4: '苍筤竹、萑苇',
  5: '木',
  6: '沟渎、弓轮',
  7: '果蓏、坚多节之木',
  8: '布、釜、大舆',
})
