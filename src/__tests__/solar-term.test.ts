import { describe, it, expect } from 'vitest'
import {
  SOLAR_TERMS,
  BRANCHES,
  solarLongitude,
  solarTermOf,
  solarTermForDate,
} from '../core/solar-term'

describe('solar-term', () => {
  it('24 个节气名自立春起，顺序正确', () => {
    expect(SOLAR_TERMS).toHaveLength(24)
    expect(SOLAR_TERMS[0]).toBe('立春')
    expect(SOLAR_TERMS[3]).toBe('春分')
    expect(SOLAR_TERMS[9]).toBe('夏至')
    expect(SOLAR_TERMS[15]).toBe('秋分')
    expect(SOLAR_TERMS[21]).toBe('冬至')
    expect(SOLAR_TERMS[23]).toBe('大寒')
  })

  it('12 地支自子起', () => {
    expect(BRANCHES).toEqual(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'])
  })

  it('黄经落在 15° 网格上时得到对应节气', () => {
    expect(solarTermOf(315).name).toBe('立春')
    expect(solarTermOf(0).name).toBe('春分')
    expect(solarTermOf(90).name).toBe('夏至')
    expect(solarTermOf(180).name).toBe('秋分')
    expect(solarTermOf(270).name).toBe('冬至')
    expect(solarTermOf(300).name).toBe('大寒')
  })

  it('12 个节上斗柄指向月建地支', () => {
    const cases: [number, number, string][] = [
      [315, 60, '寅'], // 立春
      [345, 90, '卯'], // 惊蛰
      [15, 120, '辰'], // 清明
      [45, 150, '巳'], // 立夏
      [75, 180, '午'], // 芒种
      [105, 210, '未'], // 小暑
      [135, 240, '申'], // 立秋
      [165, 270, '酉'], // 白露
      [195, 300, '戌'], // 寒露
      [225, 330, '亥'], // 立冬
      [255, 0, '子'], // 大雪
      [285, 30, '丑'], // 小寒
    ]
    for (const [longitude, azimuth, branch] of cases) {
      const term = solarTermOf(longitude)
      expect(term.handleAzimuth).toBe(azimuth)
      expect(term.branch).toBe(branch)
    }
  })

  it('黄经负值与超界值按 360 循环', () => {
    expect(solarTermOf(-45).name).toBe(solarTermOf(315).name)
    expect(solarTermOf(675).name).toBe(solarTermOf(315).name)
  })

  it('太阳黄经每天前进约 0.9856°', () => {
    // 春分跨 0°/360° 边界，差值要按 360 取模
    const delta = (solarLongitude(2026, 3, 21) - solarLongitude(2026, 3, 20) + 360) % 360
    expect(delta).toBeGreaterThan(0.97)
    expect(delta).toBeLessThan(1.0)
  })

  it('春分前后黄经在 0° 附近', () => {
    const lambda = solarLongitude(2026, 3, 21)
    expect(lambda).toBeGreaterThanOrEqual(0)
    expect(lambda).toBeLessThan(2)
  })

  it('节气中段日期得到正确节气名', () => {
    expect(solarTermForDate(2026, 1, 15).name).toBe('小寒')
    expect(solarTermForDate(2026, 2, 20).name).toBe('雨水')
    expect(solarTermForDate(2026, 4, 10).name).toBe('清明')
    expect(solarTermForDate(2026, 6, 25).name).toBe('夏至')
    expect(solarTermForDate(2026, 9, 28).name).toBe('秋分')
    expect(solarTermForDate(2026, 12, 6).name).toBe('小雪')
    expect(solarTermForDate(2026, 12, 25).name).toBe('冬至')
  })

  it('solarTermForDate 与 solarTermOf(solarLongitude) 结果一致', () => {
    const a = solarTermForDate(1990, 5, 15)
    const b = solarTermOf(solarLongitude(1990, 5, 15))
    expect(a).toEqual(b)
  })
})
