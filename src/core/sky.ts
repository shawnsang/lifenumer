/**
 * 星图极投影：北天极在原点，角度 = 赤经（顺时针），半径 = (90 − 赤纬) × scale。
 * 屏幕上方为北、右方为东，与斗柄方位角同一套方位。
 */
import { STARS, DIPPER } from './mansions'

export interface SkyPoint {
  x: number
  y: number
}

const RAD = Math.PI / 180

export function projectStar(ra: number, dec: number, scale: number, rotation = 0): SkyPoint {
  const r = (90 - dec) * scale
  const t = (ra + rotation) * RAD
  return { x: r * Math.sin(t), y: -r * Math.cos(t) }
}

/** 方位角：顺时针自北起算，度，0–360 */
function azimuthOf(from: SkyPoint, to: SkyPoint): number {
  return ((Math.atan2(to.x - from.x, -(to.y - from.y)) / RAD) % 360 + 360) % 360
}

/** 未旋转图上「天权 → 摇光」的方位角，度 */
export const DIPPER_HANDLE_AZIMUTH: number = (() => {
  const a = STARS[DIPPER[3]]
  const b = STARS[DIPPER[6]]
  return azimuthOf(projectStar(a.ra, a.dec, 1), projectStar(b.ra, b.dec, 1))
})()

/** 让斗柄指向 azimuth 所需的整片天旋转角，度 */
export function skyRotation(azimuth: number): number {
  return azimuth - DIPPER_HANDLE_AZIMUTH
}
