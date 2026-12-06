/**
 * 节气与斗柄方位。
 *
 * 太阳视黄经用 Meeus《Astronomical Algorithms》第 25 章的低精度公式，
 * 误差约 0.01°（约 15 分钟），取当天 12:00 UT。
 *
 * 斗柄方位是传统月建规则（正月建寅、二月建卯……），不是星历实测。
 */

/** 24 节气，自立春（太阳视黄经 315°）起，每 15° 一格 */
export const SOLAR_TERMS: readonly string[] = Object.freeze([
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑',
  '立秋', '处暑', '白露', '秋分', '寒露', '霜降',
  '立冬', '小雪', '大雪', '冬至', '小寒', '大寒',
])

/** 12 地支，自子（正北）起，每 30° 一格 */
export const BRANCHES: readonly string[] = Object.freeze([
  '子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥',
])

export interface SolarTerm {
  /** 节气序号 0–23，0 = 立春 */
  index: number
  /** 节气名 */
  name: string
  /** 太阳视黄经，度，0–360 */
  longitude: number
  /** 斗柄方位角，度，0–360；子 = 0 正北，卯 = 90 正东，午 = 180 正南，酉 = 270 正西 */
  handleAzimuth: number
  /** 斗柄所指地支 */
  branch: string
}

function mod360(deg: number): number {
  return ((deg % 360) + 360) % 360
}

/** 公历日期 0 时 UT 的儒略日 */
function julianDay(year: number, month: number, day: number): number {
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5
}

const RAD = Math.PI / 180

/** 太阳视黄经，度，0–360。取该日期 12:00 UT。 */
export function solarLongitude(year: number, month: number, day: number): number {
  const jd = julianDay(year, month, day) + 0.5
  const t = (jd - 2451545.0) / 36525
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
  const m = 357.52911 + 35999.05029 * t - 0.0001537 * t * t
  const mr = m * RAD
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mr) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mr) +
    0.000289 * Math.sin(3 * mr)
  const omega = 125.04 - 1934.136 * t
  const apparent = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD)
  return mod360(apparent)
}

/** 由太阳视黄经定节气与斗柄方位 */
export function solarTermOf(longitude: number): SolarTerm {
  const lambda = mod360(longitude)
  const index = Math.floor(mod360(lambda - 315) / 15)
  const handleAzimuth = mod360(lambda - 255)
  return {
    index,
    name: SOLAR_TERMS[index],
    longitude: lambda,
    handleAzimuth,
    branch: BRANCHES[Math.floor(handleAzimuth / 30)],
  }
}

/** 由公历日期定节气与斗柄方位 */
export function solarTermForDate(year: number, month: number, day: number): SolarTerm {
  return solarTermOf(solarLongitude(year, month, day))
}
