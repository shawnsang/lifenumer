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
 * 二级标题行：行首 0–3 个空格后跟 `## `。
 * Markdown 允许最多 3 个前导空格；4 个及以上缩进是代码块，不算标题。
 */
const HEADING_PATTERN = /^ {0,3}##\s+(.+)$/

/** 中日韩字符（含标点、全角符号） */
const CJK_PATTERN = /[\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/

/**
 * 合并段落内的多行。
 *
 * 软换行默认不额外插入空格：只有当上一行末字符与下一行首字符
 * 都不是中日韩字符时，才补一个空格。
 * 这样中文句子中间不会多出空格，英文单词被换行拆开时仍能正确分隔。
 */
function joinLines(lines: string[]): string {
  let out = ''
  for (const line of lines) {
    if (out === '') {
      out = line
      continue
    }
    const prev = out[out.length - 1]
    const next = line[0] ?? ''
    const needSpace = !CJK_PATTERN.test(prev) && !CJK_PATTERN.test(next)
    out += needSpace ? ` ${line}` : line
  }
  return out.trim()
}

/**
 * 把模型输出的 Markdown 切成小节。
 *
 * 规则：
 * 1. 只有行首（最多 3 个前导空格）的 `## ` 才算分节标题；
 * 2. 标题下面还没有正文时（流式刚写到标题），整段回退成普通段落，
 *    不产生「有标题没内容」的空节；
 * 3. 标题下面的空行分段，段落之间用空行隔开；
 * 4. 段落内的软换行合并，中文之间不插入多余空格。
 */
export function splitSections(markdown: string): ProfileSection[] {
  // 按 CRLF / CR / LF 统一切行，避免行尾残留 \r 影响标题匹配
  const lines = markdown.split(/\r\n|\r|\n/)
  const raw: RawSection[] = []
  let heading: string | null = null
  let headingLine: string | null = null
  let paragraphs: string[] = []
  let buffer: string[] = []

  const flushParagraph = () => {
    const text = joinLines(buffer)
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
    // 标题匹配用未 trim 的原始行，避免把缩进代码块误当成标题
    const match = HEADING_PATTERN.exec(line)
    const headingText = match ? match[1].trim() : ''
    if (match && headingText) {
      flushSection()
      heading = headingText
      headingLine = line.trim()
      continue
    }
    const trimmed = line.trim()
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
    // 加粗内容为空（如 `****`）时不当作加粗，整段按普通文本处理
    if (end === start + 2) {
      tokens.push({ type: 'text', text: rest })
      break
    }
    if (start > 0) tokens.push({ type: 'text', text: rest.slice(0, start) })
    tokens.push({ type: 'bold', text: rest.slice(start + 2, end) })
    rest = rest.slice(end + 2)
  }
  return tokens
}
