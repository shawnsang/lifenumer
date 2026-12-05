import { useEffect, useRef, useState } from 'react'
import { trigramGeometry } from './hexagram-lines'
import type { Yao } from '../../core/bagua'

interface Props {
  yao: Yao[]
  /** 每爻间隔毫秒，默认 350 */
  intervalMs?: number
  onDone?: () => void
}

/**
 * 逐爻成卦：六爻自下而上依次画出。
 *
 * 只播一次：爻画完后固定停留，不再重播。
 */
export function YaoBuildAnimation({ yao, intervalMs = 350, onDone }: Props) {
  const [count, setCount] = useState(1)
  const doneRef = useRef(false)

  // 每 intervalMs 画一爻
  useEffect(() => {
    if (count >= yao.length) return
    const timer = window.setTimeout(() => {
      setCount((prev) => (prev + 1 > yao.length ? yao.length : prev + 1))
    }, intervalMs)
    return () => window.clearTimeout(timer)
  }, [count, yao.length, intervalMs])

  // 画完最后一爻后回调一次
  useEffect(() => {
    if (count >= yao.length && !doneRef.current) {
      doneRef.current = true
      onDone?.()
    }
  }, [count, yao.length, onDone])

  // 没有爻可画时不渲染：trigramGeometry 会算出负高度，viewBox 非法
  if (yao.length === 0) return null

  const shown = yao.slice(0, count)
  const geometry = trigramGeometry(shown, { width: 64, lineHeight: 5, gap: 6 })

  return (
    <div className="yao-build">
      <svg
        width={geometry.width}
        height={geometry.height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        role="img"
        aria-label="逐爻成卦"
        style={{ display: 'block', color: 'var(--ink)' }}
      >
        {geometry.lines.map((line, index) => (
          <rect
            key={index}
            x={line.x}
            y={line.y}
            width={line.width}
            height={line.height}
            fill="currentColor"
          />
        ))}
      </svg>
      <span className="yao-build-count" data-testid="yao-count">
        {count} 爻
      </span>
      <span className="yao-build-hint">正在成卦……</span>
    </div>
  )
}
