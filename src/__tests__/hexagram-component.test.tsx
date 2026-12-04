import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Hexagram } from '../ui/components/Hexagram'

/** src/ui 下的全部源码（原始文本），用于字符禁令守护 */
const UI_SOURCES = import.meta.glob('/src/ui/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('Hexagram', () => {
  it('空爻数组不渲染 svg', () => {
    // trigramGeometry([]) 的 height 是 -gap，负的 viewBox 高度按 SVG 规范会被忽略，渲染结果不可预期
    const { container } = render(<Hexagram yao={[]} label="空卦" />)
    expect(container.querySelector('svg')).toBeNull()
    expect(container.innerHTML).toBe('')
  })
})

describe('src/ui 源码', () => {
  it('不含卦象字符', () => {
    const trigramChars = '☰☱☲☳☴☵☶☷'
    const paths = Object.keys(UI_SOURCES)
    // glob 若一条都没匹配上，这条守护就形同虚设
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) {
      for (const ch of trigramChars) {
        expect(UI_SOURCES[path].includes(ch), `${path} 含卦象字符 ${ch}`).toBe(false)
      }
    }
  })
})
