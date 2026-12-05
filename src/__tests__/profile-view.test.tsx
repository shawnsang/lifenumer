import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { describe, expect, it } from 'vitest'
import { ProfileView } from '../ui/components/ProfileView'

describe('画像渲染', () => {
  it('按二级标题渲染成小节', () => {
    render(<ProfileView markdown={'## 核心性格\n\n外柔内刚。\n\n## 优势\n\n学习力强。'} />)
    expect(screen.getByText('核心性格')).toBeInTheDocument()
    expect(screen.getByText('外柔内刚。')).toBeInTheDocument()
    expect(screen.getByText('优势')).toBeInTheDocument()
  })

  it('没有标题时按普通段落渲染', () => {
    render(<ProfileView markdown={'就是一段话。'} />)
    expect(screen.getByText('就是一段话。')).toBeInTheDocument()
  })

  it('行内加粗渲染为粗体', () => {
    render(<ProfileView markdown={'这是**重点**内容'} />)
    expect(screen.getByText('重点').tagName).toBe('STRONG')
  })

  it('空内容不渲染任何段落', () => {
    const { container } = render(<ProfileView markdown={''} />)
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })

  it('标题取自模型输出，组件不预设小节清单', () => {
    // 标题与 profile/sections.ts 里的清单无关：模型写什么就渲染什么
    const { container } = render(<ProfileView markdown={'## 模型自己起的小节\n\n正文。'} />)
    expect(screen.getByText('模型自己起的小节')).toBeInTheDocument()
    expect(container.querySelectorAll('.profile-heading')).toHaveLength(1)
  })

  it('多个小节各自成节，顺序与模型输出一致', () => {
    const { container } = render(
      <ProfileView markdown={'## 甲节\n\n甲正文。\n\n## 乙节\n\n乙正文。'} />,
    )
    const headings = Array.from(container.querySelectorAll('h3')).map((h) => h.textContent)
    expect(headings).toEqual(['甲节', '乙节'])
    expect(container.querySelectorAll('section')).toHaveLength(2)
  })
})
