import { describe, it, expect } from 'vitest'
import { STARS, MANSIONS, DIPPER, DIPPER_LINES } from '../core/mansions'

describe('mansions', () => {
  it('28 宿齐全', () => {
    expect(MANSIONS).toHaveLength(28)
    const names = MANSIONS.map((m) => m.name)
    for (const n of [
      '角宿', '亢宿', '氐宿', '房宿', '心宿', '尾宿', '箕宿',
      '斗宿', '牛宿', '女宿', '虚宿', '危宿', '室宿', '壁宿',
      '奎宿', '娄宿', '胃宿', '昴宿', '毕宿', '觜宿', '参宿',
      '井宿', '鬼宿', '柳宿', '星宿', '张宿', '翼宿', '轸宿',
    ]) {
      expect(names).toContain(n)
    }
  })

  it('共 169 颗唯一星：28 宿 162 颗 + 北斗 7 颗', () => {
    expect(Object.keys(STARS)).toHaveLength(169)
    const mansionTotal = MANSIONS.reduce((sum, m) => sum + m.stars.length, 0)
    expect(mansionTotal).toBe(162)
    expect(mansionTotal + DIPPER.length).toBe(Object.keys(STARS).length)
  })

  it('每颗星的赤经赤纬在合法范围', () => {
    for (const star of Object.values(STARS)) {
      expect(star.ra).toBeGreaterThanOrEqual(0)
      expect(star.ra).toBeLessThan(360)
      expect(star.dec).toBeGreaterThanOrEqual(-90)
      expect(star.dec).toBeLessThanOrEqual(90)
    }
  })

  it('每宿连线索引都在该宿星数范围内，且至少两星一连线', () => {
    for (const m of MANSIONS) {
      expect(m.stars.length).toBeGreaterThanOrEqual(2)
      expect(m.lines.length).toBeGreaterThanOrEqual(1)
      for (const chain of m.lines) {
        expect(chain.length).toBeGreaterThanOrEqual(2)
        for (const i of chain) {
          expect(Number.isInteger(i)).toBe(true)
          expect(i).toBeGreaterThanOrEqual(0)
          expect(i).toBeLessThan(m.stars.length)
        }
      }
    }
  })

  it('每宿与北斗引用的星都能在 STARS 里查到', () => {
    for (const m of MANSIONS) {
      for (const hip of m.stars) expect(STARS[hip]).toBeDefined()
    }
    for (const hip of DIPPER) expect(STARS[hip]).toBeDefined()
  })

  it('各宿星互不重复', () => {
    const all = MANSIONS.flatMap((m) => m.stars)
    expect(new Set(all).size).toBe(all.length)
  })

  it('北斗七星：七颗星，一条开链折线，斗口不封', () => {
    expect(DIPPER).toHaveLength(7)
    expect(DIPPER_LINES).toEqual([[0, 1, 2, 3, 4, 5, 6]])
  })

  it('参宿四与天枢坐标与 J2000 一致', () => {
    expect(STARS[27989].ra).toBeCloseTo(88.7929, 3)
    expect(STARS[27989].dec).toBeCloseTo(7.4071, 3)
    expect(STARS[54061].ra).toBeCloseTo(165.932, 3)
    expect(STARS[54061].dec).toBeCloseTo(61.751, 3)
  })
})
