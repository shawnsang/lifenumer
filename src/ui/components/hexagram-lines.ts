import type { Yao } from '../../core/bagua'

export interface LineSpec {
  x: number
  y: number
  width: number
  height: number
}

export interface Geometry {
  width: number
  height: number
  /** 自下而上：数组第 0 项是最下面一爻 */
  lines: LineSpec[]
}

export function trigramGeometry(
  yao: Yao[],
  opts: { width: number; lineHeight: number; gap: number },
): Geometry {
  const { width, lineHeight, gap } = opts
  const n = yao.length
  const lines: LineSpec[] = []

  yao.forEach((y, i) => {
    const top = (n - 1 - i) * (lineHeight + gap)
    if (y === 'yang') {
      lines.push({ x: 0, y: top, width, height: lineHeight })
    } else {
      const seg = (width - gap) / 2
      lines.push({ x: 0, y: top, width: seg, height: lineHeight })
      lines.push({ x: seg + gap, y: top, width: seg, height: lineHeight })
    }
  })

  return { width, height: n * lineHeight + (n - 1) * gap, lines }
}
