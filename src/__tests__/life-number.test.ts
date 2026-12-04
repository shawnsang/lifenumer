import { describe, it, expect } from 'vitest'
import { calculateLifeNumber, validateBirthDate, calculateAge } from '../core/life-number'

describe('calculateLifeNumber', () => {
  it('1990-05-15 → 先天 6 后天 3 组合 63', () => {
    const r = calculateLifeNumber(1990, 5, 15)
    expect(r.dateString).toBe('19900515')
    expect(r.digits).toEqual([1, 9, 9, 0, 0, 5, 1, 5])
    expect(r.sum).toBe(30)
    expect(r.root).toBe(3)
    expect(r.innate).toBe(6)
    expect(r.acquired).toBe(3)
    expect(r.combined).toBe('63')
  })

  it('2000-01-01 → 组合 44', () => {
    const r = calculateLifeNumber(2000, 1, 1)
    expect(r.sum).toBe(4)
    expect(r.root).toBe(4)
    expect(r.combined).toBe('44')
  })

  it('1980-08-08 → 组合 27', () => {
    const r = calculateLifeNumber(1980, 8, 8)
    expect(r.sum).toBe(34)
    expect(r.root).toBe(7)
    expect(r.combined).toBe('27')
  })

  it('数字和是 8 的倍数时先天数作 8', () => {
    const r = calculateLifeNumber(1999, 9, 29) // 数字和 48
    expect(r.sum).toBe(48)
    expect(r.innate).toBe(8)
  })

  it('归元数是 8 时后天数作 8', () => {
    const r = calculateLifeNumber(1999, 12, 31) // 数字和 35 → 归元 8
    expect(r.sum).toBe(35)
    expect(r.root).toBe(8)
    expect(r.innate).toBe(3)
    expect(r.acquired).toBe(8)
    expect(r.combined).toBe('38')
  })

  it('归元要反复相加到个位', () => {
    const r = calculateLifeNumber(1999, 9, 29) // 48 → 12 → 3
    expect(r.root).toBe(3)
  })
})

describe('validateBirthDate', () => {
  const today = new Date(2026, 11, 4)

  it('合法日期通过', () => {
    expect(validateBirthDate(1990, 5, 15, today)).toEqual({ ok: true })
  })

  it('拒绝不存在的日期', () => {
    const r = validateBirthDate(1990, 2, 30, today)
    expect(r.ok).toBe(false)
  })

  it('拒绝 13 月', () => {
    expect(validateBirthDate(1990, 13, 1, today).ok).toBe(false)
  })

  it('拒绝早于 1900 年', () => {
    expect(validateBirthDate(1899, 12, 31, today).ok).toBe(false)
  })

  it('拒绝未来日期', () => {
    expect(validateBirthDate(2027, 1, 1, today).ok).toBe(false)
  })

  it('今天出生算合法', () => {
    expect(validateBirthDate(2026, 12, 4, today)).toEqual({ ok: true })
  })

  it('闰年 2 月 29 日合法', () => {
    expect(validateBirthDate(1996, 2, 29, today)).toEqual({ ok: true })
  })

  it('平年 2 月 29 日非法', () => {
    expect(validateBirthDate(1997, 2, 29, today).ok).toBe(false)
  })

  it('拒绝 0 月', () => {
    expect(validateBirthDate(1990, 0, 1, today).ok).toBe(false)
  })

  it('拒绝 0 日与 32 日', () => {
    expect(validateBirthDate(1990, 5, 0, today).ok).toBe(false)
    expect(validateBirthDate(1990, 5, 32, today).ok).toBe(false)
  })

  it('拒绝非整数输入', () => {
    expect(validateBirthDate(1990, 5.5, 15, today).ok).toBe(false)
  })

  it('失败时给出中文原因', () => {
    const r = validateBirthDate(1990, 2, 30, today)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('这一天不存在，请检查日期')
  })
})

describe('calculateAge', () => {
  it('已过生日按整年算', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 11, 4))).toBe(36)
  })

  it('生日当天算整年', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 4, 15))).toBe(36)
  })

  it('未过生日减一岁', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 4, 14))).toBe(35)
  })

  it('出生当年年龄为 0', () => {
    expect(calculateAge(2026, 5, 15, new Date(2026, 11, 4))).toBe(0)
  })

  it('未满周岁的婴儿算 0 岁', () => {
    expect(calculateAge(2026, 12, 1, new Date(2026, 12, 4))).toBe(0)
  })

  it('2 月 29 日出生者在平年按 3 月 1 日过生日', () => {
    // 2000-02-29 生于 2026-02-28：平年，尚未到 3/1
    expect(calculateAge(2000, 2, 29, new Date(2026, 1, 28))).toBe(25)
    // 2000-02-29 生于 2026-03-01：已过生日
    expect(calculateAge(2000, 2, 29, new Date(2026, 2, 1))).toBe(26)
    // 闰年当年 2 月 29 日当天
    expect(calculateAge(2000, 2, 29, new Date(2024, 1, 29))).toBe(24)
  })
})
