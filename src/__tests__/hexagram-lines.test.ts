import { describe, it, expect } from 'vitest'
import { trigramGeometry } from '../ui/components/hexagram-lines'
import type { Yao } from '../core/bagua'

describe('trigramGeometry', () => {
  it('阳爻是一条整线', () => {
    const g = trigramGeometry(['yang'], { width: 60, lineHeight: 5, gap: 5 })
    expect(g.width).toBe(60)
    expect(g.height).toBe(5)
    expect(g.lines).toEqual([{ x: 0, y: 0, width: 60, height: 5 }])
  })

  it('阴爻是中间断开的两段', () => {
    const g = trigramGeometry(['yin'], { width: 60, lineHeight: 5, gap: 6 })
    expect(g.lines).toEqual([
      { x: 0, y: 0, width: 27, height: 5 },
      { x: 33, y: 0, width: 27, height: 5 },
    ])
  })

  it('三爻自下而上排列，y 坐标递减', () => {
    const g = trigramGeometry(['yang', 'yin', 'yang'], { width: 34, lineHeight: 4, gap: 4 })
    expect(g.height).toBe(20)
    const ys = [...new Set(g.lines.map((l) => l.y))]
    // 自下而上：初爻 y=16，二爻 y=8，三爻 y=0；每爻高 4，爻间留 4，首尾贴边
    expect(ys).toEqual([16, 8, 0])
  })

  it('六爻高度正确', () => {
    const g = trigramGeometry(['yin', 'yang', 'yin', 'yang', 'yin', 'yang'], {
      width: 64,
      lineHeight: 5,
      gap: 5,
    })
    expect(g.height).toBe(55)
    expect(new Set(g.lines.map((l) => l.y)).size).toBe(6)
  })

  it('阴爻两段加上间隙正好铺满总宽，不溢出也不留白', () => {
    const cases = [
      { width: 60, gap: 6 },
      { width: 34, gap: 4 },
      { width: 64, gap: 6 },
      { width: 51, gap: 5 },
    ]
    for (const { width, gap } of cases) {
      const g = trigramGeometry(['yin'], { width, lineHeight: 5, gap })
      const [left, right] = g.lines
      expect(left.x).toBe(0) // 左段贴左边界
      expect(right.x - (left.x + left.width)).toBe(gap) // 中间只留一个间隙
      expect(left.width + gap + right.width).toBe(width) // 两段加间隙等于总宽，不留白
      expect(right.x + right.width).toBe(width) // 右段贴右边界，不溢出
    }
  })

  it('六爻自下而上：y 逐爻递减，且每一段都落在画布内', () => {
    const yao: Yao[] = ['yang', 'yin', 'yang', 'yin', 'yin', 'yang']
    const g = trigramGeometry(yao, { width: 64, lineHeight: 5, gap: 5 })

    // 数组第 0 项是最下面一爻（y 最大），最后一项是最上面一爻（y=0）
    const rows = [...new Set(g.lines.map((l) => l.y))]
    expect(rows).toEqual([50, 40, 30, 20, 10, 0])

    // 阳爻一段、阴爻两段：3 阳 + 3 阴 = 3 + 6 = 9 段
    expect(g.lines).toHaveLength(9)

    for (const l of g.lines) {
      expect(l.height).toBe(5)
      expect(l.x).toBeGreaterThanOrEqual(0)
      expect(l.y).toBeGreaterThanOrEqual(0)
      expect(l.x + l.width).toBeLessThanOrEqual(g.width)
      expect(l.y + l.height).toBeLessThanOrEqual(g.height)
    }
  })
})
