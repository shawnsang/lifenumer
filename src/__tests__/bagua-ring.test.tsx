import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BaguaRing } from '../ui/components/BaguaRing'
import { MANSIONS, DIPPER, STARS } from '../core/mansions'
import { skyRotation, projectStar } from '../core/sky'
import { solarTermForDate } from '../core/solar-term'

describe('BaguaRing', () => {
  it('八个槽位各有一卦，用 SVG 线条绘制', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot')).toHaveLength(8)
    expect(container.querySelectorAll('.bagua-ring-slot svg')).toHaveLength(8)
    expect(container.textContent).not.toMatch(/[☰☱☲☳☴☵☶☷]/)
  })

  it('槽位只显示卦名，不显示动物物象', () => {
    render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(screen.getByText('乾')).toBeTruthy()
    expect(screen.queryByText('马')).toBeNull()
    expect(screen.queryByText('雉、鳖、蟹、龟')).toBeNull()
  })

  it('星图层是 28 宿真实星图：162 颗星，宿内连线按宿数齐备', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const starCount = MANSIONS.reduce((n, m) => n + m.stars.length, 0)
    expect(starCount).toBe(162)
    expect(container.querySelectorAll('.bagua-stars circle')).toHaveLength(162)
    const lineCount = MANSIONS.reduce((n, m) => n + m.lines.length, 0)
    expect(container.querySelectorAll('.bagua-mansion-line')).toHaveLength(lineCount)
  })

  it('星图不显示宿名', () => {
    render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(screen.queryByText('角宿')).toBeNull()
    expect(screen.queryByText('参宿')).toBeNull()
  })

  it('北斗七星：七颗星，一条开链折线，斗口不封', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-dipper circle')).toHaveLength(DIPPER.length)
    const lines = container.querySelectorAll('.bagua-dipper-line')
    expect(lines).toHaveLength(1)
    // 一条折线七个顶点，不闭合
    expect(lines[0].getAttribute('points')?.trim().split(/\s+/)).toHaveLength(7)
  })

  it('未填日期：不显示组合数与卦名，北斗不变淡', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelector('.bagua-ring-center-num')).toBeNull()
    expect(container.querySelector('.bagua-dipper')?.classList.contains('dim')).toBe(false)
  })

  it('未填日期：不高亮、无提示行', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(0)
    expect(container.querySelector('.bagua-hints')).toBeNull()
  })

  it('填入 6 与 3：坎与离高亮，环心显示 63 与水火既济，北斗变淡保留', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    const active = container.querySelectorAll('.bagua-ring-slot[data-active="true"]')
    expect([...active].map((el) => el.getAttribute('data-gua')).sort()).toEqual(['3', '6'])
    expect(screen.getByText('63')).toBeTruthy()
    expect(screen.getByText('水火既济')).toBeTruthy()
    expect(container.querySelectorAll('.bagua-dipper circle')).toHaveLength(7)
    expect(container.querySelector('.bagua-dipper')?.classList.contains('dim')).toBe(true)
  })

  it('提示行：先天坎带色名，后天离只有卦名', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    const innate = container.querySelector('.bagua-hint[data-role="innate"]')?.textContent
    const acquired = container.querySelector('.bagua-hint[data-role="acquired"]')?.textContent
    expect(innate).toBe('先天 坎 · 赤')
    expect(acquired).toBe('后天 离')
  })

  it('先天与后天同卦：只高亮一次，提示两行都出', () => {
    const { container } = render(<BaguaRing innate={1} acquired={1} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(1)
    expect(container.querySelectorAll('.bagua-hint')).toHaveLength(2)
  })

  it('八卦按后天方位排布：自北起顺时针为坎艮震巽离坤兑乾', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const slots = [...container.querySelectorAll('.bagua-ring-slot')]
    expect(slots.map((el) => el.getAttribute('data-gua'))).toEqual([
      '6', '7', '4', '5', '3', '8', '2', '1',
    ])
  })

  it('未传日期时显示今天的节气行', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const text = container.querySelector('.bagua-term')?.textContent ?? ''
    expect(text).toMatch(/^[一-龥]{2} · 斗柄指[一-龥]$/)
  })

  it('传入日期时显示该日期的节气：2026-12-06 为小雪、斗柄指亥', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 12, day: 6 }} />,
    )
    expect(container.querySelector('.bagua-term')?.textContent).toBe('小雪 · 斗柄指亥')
  })

  it('传入日期时显示该日期的节气：2026-02-20 为雨水、斗柄指寅', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 2, day: 20 }} />,
    )
    expect(container.querySelector('.bagua-term')?.textContent).toBe('雨水 · 斗柄指寅')
  })

  it('节气行不随日期是否填写而消失', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    expect(container.querySelector('.bagua-term')).not.toBeNull()
  })

  it('星点按未旋转投影绘制，旋转角交给 CSS（避免转两次）', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 12, day: 6 }} />,
    )
    const line = container.querySelector('.bagua-dipper-line') as SVGPolylineElement
    const points = line
      .getAttribute('points')!
      .trim()
      .split(/\s+/)
      .map((p) => p.split(',').map(Number))
    // 1.35 与 180 是组件里的 SKY_SCALE 与 SKY_CENTER，改动它们时这里要同步
    const expected = projectStar(STARS[DIPPER[0]].ra, STARS[DIPPER[0]].dec, 1.35)
    expect(points[0][0]).toBeCloseTo(180 + expected.x, 1)
    expect(points[0][1]).toBeCloseTo(180 + expected.y, 1)
    // 28 宿星点同样按未旋转投影
    const star = container.querySelector('.bagua-star') as SVGCircleElement
    const firstMansion = MANSIONS[0]
    const mansionPoint = projectStar(
      STARS[firstMansion.stars[0]].ra,
      STARS[firstMansion.stars[0]].dec,
      1.35,
    )
    expect(Number(star.getAttribute('cx'))).toBeCloseTo(180 + mansionPoint.x, 1)
    expect(Number(star.getAttribute('cy'))).toBeCloseTo(180 + mansionPoint.y, 1)
  })

  it('星图带着节气旋转角', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 12, day: 6 }} />,
    )
    const sky = container.querySelector('.bagua-sky') as SVGElement
    const rotation = skyRotation(solarTermForDate(2026, 12, 6).handleAzimuth)
    expect(sky.getAttribute('data-sky-rotation')).toBe(rotation.toFixed(3))
  })
})
