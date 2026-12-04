import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { calculateLifeNumber } from '../core/life-number'
import { getXiang } from '../core/xiang'
import { Report } from '../ui/pages/Report'

const noop = () => {}

function renderReport(year: number, month: number, day: number) {
  return render(
    <Report birth={{ year, month, day, gender: '男' }} onBack={noop} onOpenSettings={noop} />,
  )
}

function texts(container: HTMLElement, selector: string): string[] {
  return Array.from(container.querySelectorAll(selector)).map((el) => el.textContent ?? '')
}

/**
 * 除五行外的全部取象取值（含说卦传原文）。
 * 产品硬约束：取象只作大模型的知识底座，不在界面上展示。
 */
function forbiddenXiangValues(n: number): string[] {
  const x = getXiang(n)
  return [
    ...[
      x.virtue,
      x.directionLater,
      x.directionEarlier,
      x.family,
      x.body,
      x.animal,
      x.plant,
      x.season,
      x.color,
    ].flatMap((f) => (f ? [f.value] : [])),
    ...x.quotes,
  ]
}

describe('Report 渲染', () => {
  it('基本信息、组合数与卦名', () => {
    const { container } = renderReport(1990, 5, 15)
    expect(container.querySelector('.report-meta')?.textContent).toMatch(
      /^1990年5月15日 · 男 · \d+ 周岁$/,
    )
    expect(container.querySelector('.report-number')?.textContent).toBe('63')
    expect(container.querySelector('.report-hexname')?.textContent).toBe('火水未济')
  })

  it('先后天卦名与五行、关系文案', () => {
    const { container } = renderReport(1990, 5, 15)
    expect(texts(container, '.gua-name')).toEqual(['坎', '离'])
    expect(texts(container, '.gua-meta')).toEqual(['先天 · 水', '后天 · 火'])
    expect(container.querySelector('.gua-relation-text')?.textContent).toBe('水克火')
    expect(container.querySelector('.gua-relation-sub')?.textContent).toBe('体克用')
    expect(container.querySelector('.hexagram-caption')?.textContent).toBe('上离下坎')
  })

  it('推演过程五步（归元一步时只显示一步）', () => {
    const { container } = renderReport(1990, 5, 15)
    expect(texts(container, '.steps li')).toEqual([
      '1 + 9 + 9 + 0 + 0 + 5 + 1 + 5 = 30',
      '先天数：30 ÷ 8 余 6 → 6（坎）',
      '归元：30 → 3',
      '后天数：3 ÷ 8 余 3 → 3（离）',
      '组合数：63 → 上离下坎 = 火水未济',
    ])
  })

  it('归元多步时显示完整过程链，余 0 作 8 不与余数叠加', () => {
    const { container } = renderReport(1999, 9, 29)
    expect(container.querySelector('.report-number')?.textContent).toBe('83')
    expect(container.querySelector('.report-hexname')?.textContent).toBe('火地晋')
    expect(texts(container, '.steps li')).toEqual([
      '1 + 9 + 9 + 9 + 0 + 9 + 2 + 9 = 48',
      '先天数：48 ÷ 8 余 0 作 8 → 8（坤）',
      '归元：48 → 12 → 3',
      '后天数：3 ÷ 8 余 3 → 3（离）',
      '组合数：83 → 上离下坤 = 火地晋',
    ])
    expect(container.textContent).not.toContain('余 0（余 0 作 8）')
  })

  it('取象字段不上屏（卦德、方位、家庭、身体、动物、植物、时令、颜色、原文）', () => {
    for (const [year, month, day] of [
      [1990, 5, 15],
      [1999, 9, 29],
    ] as const) {
      const { container, unmount } = renderReport(year, month, day)
      const text = container.textContent ?? ''
      const { innate, acquired } = calculateLifeNumber(year, month, day)
      for (const n of [innate, acquired]) {
        const values = forbiddenXiangValues(n)
        // 守卫本身不能是空的，否则这条断言形同虚设
        expect(values.length).toBeGreaterThan(0)
        for (const v of values) {
          expect(text.includes(v), `${year}-${month}-${day} 卦数 ${n} 的取象「${v}」不应上屏`).toBe(
            false,
          )
        }
      }
      unmount()
    }
  })

  it('用 main 地标承载页面内容', () => {
    const { container } = renderReport(1990, 5, 15)
    expect(container.querySelectorAll('main.page')).toHaveLength(1)
  })
})
