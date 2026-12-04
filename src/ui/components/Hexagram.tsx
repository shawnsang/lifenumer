import { getGua, type GuaNumber, type Yao } from '../../core/bagua'
import { trigramGeometry } from './hexagram-lines'

interface HexagramProps {
  yao: Yao[]
  label: string
  width?: number
  lineHeight?: number
  gap?: number
}

export function Hexagram({ yao, label, width = 64, lineHeight = 5, gap = 6 }: HexagramProps) {
  // 空数组会算出负高度，渲染无意义，直接不渲染
  if (yao.length === 0) return null
  const g = trigramGeometry(yao, { width, lineHeight, gap })
  return (
    <svg
      width={g.width}
      height={g.height}
      viewBox={`0 0 ${g.width} ${g.height}`}
      role="img"
      aria-label={label}
      style={{ display: 'block', color: 'var(--ink)' }}
    >
      {g.lines.map((l, i) => (
        <rect key={i} x={l.x} y={l.y} width={l.width} height={l.height} fill="currentColor" />
      ))}
    </svg>
  )
}

interface TrigramProps {
  number: GuaNumber
  label: string
  width?: number
  lineHeight?: number
  gap?: number
}

export function Trigram({ number, label, width = 34, lineHeight = 4, gap = 4 }: TrigramProps) {
  return (
    <Hexagram
      yao={getGua(number).yao}
      label={label}
      width={width}
      lineHeight={lineHeight}
      gap={gap}
    />
  )
}
