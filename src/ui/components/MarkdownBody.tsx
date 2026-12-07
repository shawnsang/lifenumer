import { Fragment } from 'react'
import { parseInline, splitSections } from '../../llm/sections'

interface Props {
  markdown: string
  /**
   * 样式前缀：根节点用前缀本身，小节 / 标题 / 段落依次是
   * `${classPrefix}-section`、`${classPrefix}-heading`、`${classPrefix}-paragraph`。
   * 画像用 profile，追问回答用 answer。
   */
  classPrefix: string
}

/**
 * 把模型输出的 Markdown 排成小节：行内只支持 **加粗**。
 *
 * 标题完全取自模型输出，组件不内置任何标题清单，
 * 也不认识取象数据：这里只把模型写的字原样排出来。
 */
export function MarkdownBody({ markdown, classPrefix }: Props) {
  const sections = splitSections(markdown)
  if (sections.length === 0) return null
  return (
    <div className={classPrefix}>
      {sections.map((section, index) => (
        <section className={`${classPrefix}-section`} key={index}>
          {section.heading && <h3 className={`${classPrefix}-heading`}>{section.heading}</h3>}
          {section.paragraphs.map((paragraph, pIndex) => (
            <p className={`${classPrefix}-paragraph`} key={pIndex}>
              {parseInline(paragraph).map((token, tIndex) =>
                token.type === 'bold' ? (
                  <strong key={tIndex}>{token.text}</strong>
                ) : (
                  <Fragment key={tIndex}>{token.text}</Fragment>
                ),
              )}
            </p>
          ))}
        </section>
      ))}
    </div>
  )
}
