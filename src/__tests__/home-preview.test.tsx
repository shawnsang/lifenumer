import { describe, it, expect } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import { Home } from '../ui/pages/Home'

describe('首页取象预览', () => {
  it('页面不出现标题与说明文字，主按钮为「取象推演」', () => {
    render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    expect(screen.queryByRole('heading', { name: '取象' })).toBeNull()
    expect(screen.queryByText('生命数字计算 · 易经取象推演')).toBeNull()
    expect(screen.getByRole('button', { name: '取象推演' })).toBeTruthy()
    expect(screen.queryByText('起卦')).toBeNull()
  })

  it('填入有效日期后出现先天与后天提示', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '1990-05-15' } })
    expect(container.querySelector('.bagua-hint[data-role="innate"]')?.textContent).toBe(
      '先天 坎 · 赤',
    )
    expect(container.querySelector('.bagua-hint[data-role="acquired"]')?.textContent).toBe(
      '后天 离',
    )
  })

  it('日期无效时不显示提示', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '2099-01-01' } })
    expect(container.querySelector('.bagua-hints')).toBeNull()
  })

  it('性别胶囊：选中后 data-value 跟随，未选时为空', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const capsule = container.querySelector('.capsule') as HTMLElement
    expect(capsule.getAttribute('data-value')).toBe('')
    fireEvent.click(screen.getByRole('radio', { name: '女' }))
    expect(capsule.getAttribute('data-value')).toBe('女')
  })

  it('填入日期后节气行随之改变', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '1990-05-15' } })
    expect(container.querySelector('.bagua-term')?.textContent).toBe('立夏 · 斗柄指巳')
  })

  it('日期无效时节气行退回今天', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const before = container.querySelector('.bagua-term')?.textContent
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '2099-01-01' } })
    expect(container.querySelector('.bagua-term')?.textContent).toBe(before)
  })
})
