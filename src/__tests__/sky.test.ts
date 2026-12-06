import { describe, it, expect } from 'vitest'
import { projectStar, DIPPER_HANDLE_AZIMUTH, skyRotation } from '../core/sky'

describe('sky', () => {
  it('北天极在原点', () => {
    expect(projectStar(123, 90, 2)).toEqual({ x: 0, y: 0 })
  })

  it('赤经 0°、赤纬 0° 落在正上方（北）', () => {
    const p = projectStar(0, 0, 2)
    expect(p.x).toBeCloseTo(0, 10)
    expect(p.y).toBeCloseTo(-180, 10)
  })

  it('赤经 90°、赤纬 0° 落在正右方（东）', () => {
    const p = projectStar(90, 0, 2)
    expect(p.x).toBeCloseTo(180, 10)
    expect(p.y).toBeCloseTo(0, 10)
  })

  it('半径与 scale 成正比，与赤纬成线性', () => {
    const r1 = Math.hypot(projectStar(30, 60, 1).x, projectStar(30, 60, 1).y)
    const r2 = Math.hypot(projectStar(30, 60, 2).x, projectStar(30, 60, 2).y)
    expect(r2).toBeCloseTo(r1 * 2, 10)
    expect(r1).toBeCloseTo(30, 10)
  })

  it('rotation 让整片天顺时针转同一个角度', () => {
    const a = projectStar(0, 0, 1, 90)
    const b = projectStar(90, 0, 1, 0)
    expect(a.x).toBeCloseTo(b.x, 10)
    expect(a.y).toBeCloseTo(b.y, 10)
  })

  it('未旋转图上斗柄（天权→摇光）方位角约 258°', () => {
    expect(DIPPER_HANDLE_AZIMUTH).toBeCloseTo(258.15, 1)
  })

  it('skyRotation 把斗柄转到指定方位角', () => {
    const rot = skyRotation(60)
    expect(rot).toBeCloseTo(60 - DIPPER_HANDLE_AZIMUTH, 10)
    // 转完之后，天权→摇光 的方位角就是 60°
    const a = projectStar(183.85650263625, 57.03261544611, 1, rot)
    const b = projectStar(206.885157342, 49.313266729, 1, rot)
    const azimuth = ((Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI + 360) % 360
    expect(azimuth).toBeCloseTo(60, 6)
  })
})
