export interface ProfileSection {
  /** 二级标题文本；没有标题时为 null */
  heading: string | null
  paragraphs: string[]
}

export interface InlineToken {
  type: 'text' | 'bold'
  text: string
}

interface RawSection {
  heading: string | null
  headingLine: string | null
  paragraphs: string[]
}

/**
 * 把模型输出的 Markdown 切成小节。
 *
 * 规则：
 * 1. 只有行首的 `## ` 才算分节标题；
 * 2. 标题下面还没有正文时（流式刚写到标题），整段回退成普通段落，
 *    不产生「有标题没内容」的空节；
 * 3. 标题下面的空行分段，段落之间用空行隔开。
 */
export function splitSections(markdown: string): ProfileSection[] {
  const lines = markdown.split('\n')
  const raw: RawSection[] = []
  let heading: string | null = null
  let headingLine: string | null = null
  let paragraphs: string[] = []
  let buffer: string[] = []

  const flushParagraph = () => {
    const text = buffer.join(' ').trim()
    if (text) paragraphs.push(text)
    buffer = []
  }
  const flushSection = () => {
    flushParagraph()
    if (heading !== null || paragraphs.length > 0) {
      raw.push({ heading, headingLine, paragraphs })
    }
    heading = null
    headingLine = null
    paragraphs = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    const match = /^##\s+(.+)$/.exec(trimmed)
    if (match) {
      flushSection()
      heading = match[1].trim()
      headingLine = trimmed
      continue
    }
    if (trimmed === '') {
      flushParagraph()
      continue
    }
    buffer.push(trimmed)
  }
  flushSection()

  return raw.map((section) => {
    if (section.heading !== null && section.paragraphs.length === 0) {
      const line = section.headingLine ?? `## ${section.heading}`
      return { heading: null, paragraphs: [line] }
    }
    return { heading: section.heading, paragraphs: section.paragraphs }
  })
}

/** 行内标记解析：目前只支持 **加粗**，其它字符原样保留 */
export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  let rest = text
  while (rest.length > 0) {
    const start = rest.indexOf('**')
    if (start === -1) {
      tokens.push({ type: 'text', text: rest })
      break
    }
    const end = rest.indexOf('**', start + 2)
    if (end === -1) {
      tokens.push({ type: 'text', text: rest })
      break
    }
    if (start > 0) tokens.push({ type: 'text', text: rest.slice(0, start) })
    tokens.push({ type: 'bold', text: rest.slice(start + 2, end) })
    rest = rest.slice(end + 2)
  }
  return tokens
}
