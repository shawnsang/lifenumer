import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Hexagram } from '../ui/components/Hexagram'

/**
 * 全部前端源码（原始文本），用于字符禁令守护。
 * 覆盖 src/ 全树（含 .css 与 src/ 根部的 App.tsx、main.tsx、global.css）——
 * CSS 的 content 属性是装饰字形的自然位置，漏掉它等于留了后门。
 * 测试目录自身含卦象字符字面量，故排除。
 */
const UI_SOURCES = import.meta.glob('/src/**/*.{ts,tsx,css}', {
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

describe('src 源码', () => {
  it('不含卦象字符', () => {
    const trigramChars = '\u2630\u2631\u2632\u2633\u2634\u2635\u2636\u2637'
    const paths = Object.keys(UI_SOURCES).filter((p) => !p.includes('__tests__'))
    // glob 若一条都没匹配上，这条守护就形同虚设
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) {
      for (const ch of trigramChars) {
        expect(UI_SOURCES[path].includes(ch), `${path} 含卦象字符 ${ch}`).toBe(false)
      }
    }
  })
})
