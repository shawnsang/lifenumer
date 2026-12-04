export interface LifeNumberResult {
  /** 8 位日期串，如 "19900515" */
  dateString: string
  /** dateString 的各位数字 */
  digits: number[]
  /** 各位数字之和 */
  sum: number
  /** 归元数：反复相加到个位，1–9 */
  root: number
  /** 先天数：sum % 8，余 0 作 8 */
  innate: number
  /** 后天数：root % 8，余 0 作 8 */
  acquired: number
  /** 组合数：先天数与后天数拼接，如 "63" */
  combined: string
}

export type DateValidation = { ok: true } | { ok: false; reason: string }

function digitalRoot(n: number): number {
  let v = n
  while (v >= 10) {
    v = String(v).split('').reduce((acc, d) => acc + Number(d), 0)
  }
  return v
}

function toEight(n: number): number {
  const r = n % 8
  return r === 0 ? 8 : r
}

export function calculateLifeNumber(year: number, month: number, day: number): LifeNumberResult {
  const dateString =
    String(year).padStart(4, '0') + String(month).padStart(2, '0') + String(day).padStart(2, '0')
  const digits = dateString.split('').map(Number)
  const sum = digits.reduce((acc, d) => acc + d, 0)
  const root = digitalRoot(sum)
  const innate = toEight(sum)
  const acquired = toEight(root)
  return { dateString, digits, sum, root, innate, acquired, combined: `${innate}${acquired}` }
}

export function validateBirthDate(
  year: number,
  month: number,
  day: number,
  today: Date = new Date(),
): DateValidation {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { ok: false, reason: '请输入完整的出生日期' }
  }
  if (year < 1900) return { ok: false, reason: '年份不能早于 1900 年' }
  if (month < 1 || month > 12) return { ok: false, reason: '月份不正确' }
  if (day < 1 || day > 31) return { ok: false, reason: '日期不正确' }

  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return { ok: false, reason: '这一天不存在，请检查日期' }
  }

  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (d.getTime() > t.getTime()) return { ok: false, reason: '出生日期不能晚于今天' }

  return { ok: true }
}

export function calculateAge(
  year: number,
  month: number,
  day: number,
  today: Date = new Date(),
): number {
  // 2 月 29 日出生者在平年按 3 月 1 日过生日
  let effectiveMonth = month
  let effectiveDay = day
  if (month === 2 && day === 29) {
    const isLeapYear =
      (today.getFullYear() % 4 === 0 && today.getFullYear() % 100 !== 0) ||
      today.getFullYear() % 400 === 0
    if (!isLeapYear) {
      effectiveMonth = 3
      effectiveDay = 1
    }
  }

  let age = today.getFullYear() - year
  const beforeBirthday =
    today.getMonth() < effectiveMonth - 1 ||
    (today.getMonth() === effectiveMonth - 1 && today.getDate() < effectiveDay)
  if (beforeBirthday) age -= 1
  return age
}
