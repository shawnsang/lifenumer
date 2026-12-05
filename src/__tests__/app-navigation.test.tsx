import { describe, it, expect } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import App from '../App'
import { Home } from '../ui/pages/Home'

/** 取某个可访问名对应的按钮 */
function buttonByText(text: string): HTMLElement {
  const el = screen.getByRole('button', { name: text })
  return el as HTMLElement
}

describe('App 视图流转', () => {
  it('首页进设置页，返回时回到首页', () => {
    render(<App />)
    fireEvent.click(buttonByText('设置'))
    expect(screen.getByRole('heading', { name: '主题' })).toBeTruthy()
    fireEvent.click(buttonByText('返回'))
    // 返回首页而不是报告页：首页有「起卦」标题与出生日期输入
    expect(screen.getByRole('heading', { name: '起卦' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: '推演过程' })).toBeNull()
  })

  it('报告页进设置页，返回时回到报告页', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '1990-05-15' } })
    fireEvent.click(screen.getByRole('radio', { name: '男' }))
    fireEvent.click(buttonByText('起卦'))
    expect(screen.getByText('推演过程').tagName.toLowerCase()).toBe('summary')

    fireEvent.click(buttonByText('设置'))
    expect(screen.getByRole('heading', { name: '主题' })).toBeTruthy()
    fireEvent.click(buttonByText('返回'))
    // 返回报告页而不是首页
    expect(screen.getByText('推演过程').tagName.toLowerCase()).toBe('summary')
    expect(screen.queryByRole('heading', { name: '起卦' })).toBeNull()
  })
})

describe('性别 radiogroup', () => {
  it('方向键切换选中项并移动焦点', () => {
    render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const male = screen.getByRole('radio', { name: '男' }) as HTMLButtonElement
    const female = screen.getByRole('radio', { name: '女' }) as HTMLButtonElement

    male.focus()
    fireEvent.keyDown(male, { key: 'ArrowRight' })
    expect(female.getAttribute('aria-checked')).toBe('true')
    expect(male.getAttribute('aria-checked')).toBe('false')
    expect(document.activeElement).toBe(female)

    fireEvent.keyDown(female, { key: 'ArrowRight' })
    expect(male.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(male)
  })

  it('roving tabindex：整组在 Tab 序列里只占一个停靠点', () => {
    render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const male = screen.getByRole('radio', { name: '男' }) as HTMLButtonElement
    const female = screen.getByRole('radio', { name: '女' }) as HTMLButtonElement

    // 尚未选择时，第一项可 Tab 进入
    expect(male.getAttribute('tabindex')).toBe('0')
    expect(female.getAttribute('tabindex')).toBe('-1')

    fireEvent.click(male)
    expect(male.getAttribute('tabindex')).toBe('0')
    expect(female.getAttribute('tabindex')).toBe('-1')
  })

  it('Home/End 跳到首末项', () => {
    render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const male = screen.getByRole('radio', { name: '男' }) as HTMLButtonElement
    const female = screen.getByRole('radio', { name: '女' }) as HTMLButtonElement

    male.focus()
    fireEvent.keyDown(male, { key: 'End' })
    expect(female.getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(female, { key: 'Home' })
    expect(male.getAttribute('aria-checked')).toBe('true')
  })
})
