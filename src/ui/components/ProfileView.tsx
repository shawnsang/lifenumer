import { MarkdownBody } from './MarkdownBody'

interface Props {
  markdown: string
}

/**
 * 把 Markdown 画像渲染成卷轴上的小节。
 *
 * 复用通用的 Markdown 渲染组件，样式前缀是 profile。
 */
export function ProfileView({ markdown }: Props) {
  return <MarkdownBody markdown={markdown} classPrefix="profile" />
}
