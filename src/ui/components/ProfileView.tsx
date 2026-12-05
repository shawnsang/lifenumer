import { Fragment } from 'react'
import { parseInline, splitSections } from '../../llm/sections'

interface Props {
  markdown: string
}

/**
 * 把 Markdown 画像渲染成卷轴上的小节；行内只支持 **加粗**。
 *
 * 小节标题完全取自模型输出，组件不内置任何标题清单，
 * 也不认识取象数据：这里只把模型写的字原样排出来。
 */
export function ProfileView({ markdown }: Props) {
  const sections = splitSections(markdown)
  if (sections.length === 0) return null
  return (
    <div className="profile">
      {sections.map((section, index) => (
        <section className="profile-section" key={index}>
          {section.heading && <h3 className="profile-heading">{section.heading}</h3>}
          {section.paragraphs.map((paragraph, pIndex) => (
            <p className="profile-paragraph" key={pIndex}>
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
