import { describe, expect, it } from 'vitest'
import { parseInline, splitSections } from '../llm/sections'

describe('splitSections', () => {
  it('按二级标题切分成多节', () => {
    const md = '## 核心性格\n\n外柔内刚。\n\n## 优势\n\n学习力强。'
    const sections = splitSections(md)
    expect(sections).toHaveLength(2)
    expect(sections[0].heading).toBe('核心性格')
    expect(sections[0].paragraphs).toEqual(['外柔内刚。'])
    expect(sections[1].heading).toBe('优势')
  })

  it('没有标题时整段作为一节兜底', () => {
    const sections = splitSections('就是一段话。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['就是一段话。'])
  })

  it('流式过程中的半截标题不产生空节', () => {
    const sections = splitSections('## 核心')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['## 核心'])
  })

  it('同一节里的多个段落分开成数组元素', () => {
    const sections = splitSections('## 优势\n\n第一段。\n\n第二段。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('优势')
    expect(sections[0].paragraphs).toEqual(['第一段。', '第二段。'])
  })

  it('空文本返回空数组', () => {
    expect(splitSections('')).toEqual([])
  })

  it('一级标题按普通文本处理，不当作分节', () => {
    const sections = splitSections('# 标题\n\n正文。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['# 标题', '正文。'])
  })

  it('缩进 4 空格的二级标题按正文处理，不当作标题', () => {
    const sections = splitSections('    ## 缩进标题\n\n正文。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['## 缩进标题', '正文。'])
  })

  it('标题行首 3 个空格仍算标题', () => {
    const sections = splitSections('   ## 核心性格\n\n外柔内刚。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('核心性格')
    expect(sections[0].paragraphs).toEqual(['外柔内刚。'])
  })

  it('三级标题按正文处理，归入当前节', () => {
    const sections = splitSections('## 核心\n\n### 三级小标题\n\n正文。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('核心')
    expect(sections[0].paragraphs).toEqual(['### 三级小标题', '正文。'])
  })

  it('段落内多行合并，中文之间不插入空格', () => {
    const sections = splitSections('## 核心\n\n第一行\n第二行')
    expect(sections).toHaveLength(1)
    expect(sections[0].paragraphs).toEqual(['第一行第二行'])
  })

  it('段落内多行合并，英文之间补一个空格', () => {
    const sections = splitSections('## 核心\n\nhello\nworld')
    expect(sections).toHaveLength(1)
    expect(sections[0].paragraphs).toEqual(['hello world'])
  })

  it('标题行尾空白被去掉', () => {
    const sections = splitSections('## 优势   \n\n学习力强。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('优势')
    expect(sections[0].paragraphs).toEqual(['学习力强。'])
  })

  it('CRLF 换行也能正确切分', () => {
    const sections = splitSections('## 核心\r\n\r\n外柔内刚。\r\n')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('核心')
    expect(sections[0].paragraphs).toEqual(['外柔内刚。'])
  })

  it('列表行按普通正文拼接，不解析列表结构', () => {
    const sections = splitSections('## 优势\n\n- 第一项\n- 第二项')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('优势')
    expect(sections[0].paragraphs).toEqual(['- 第一项- 第二项'])
  })
})

describe('parseInline', () => {
  it('识别 **加粗** 片段', () => {
    expect(parseInline('这是**重点**内容')).toEqual([
      { type: 'text', text: '这是' },
      { type: 'bold', text: '重点' },
      { type: 'text', text: '内容' },
    ])
  })

  it('没有加粗时返回单个文本片段', () => {
    expect(parseInline('普通文字')).toEqual([{ type: 'text', text: '普通文字' }])
  })

  it('未闭合的 ** 不当作加粗', () => {
    expect(parseInline('这是**未闭合')).toEqual([{ type: 'text', text: '这是**未闭合' }])
  })

  it('空串返回空数组', () => {
    expect(parseInline('')).toEqual([])
  })

  it('空加粗不产出空的加粗片段', () => {
    expect(parseInline('****')).toEqual([{ type: 'text', text: '****' }])
  })

  it('空加粗后面的正文仍作为普通文本', () => {
    expect(parseInline('****后面')).toEqual([{ type: 'text', text: '****后面' }])
  })
})
