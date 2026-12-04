export type ThemeId = 'xuanzhi' | 'xuanjin' | 'qingci'

export interface ThemeMeta {
  id: ThemeId
  name: string
  description: string
}

export const THEMES: ThemeMeta[] = [
  { id: 'xuanzhi', name: '宣纸墨色', description: '米白宣纸底、墨黑字、朱砂点睛' },
  { id: 'xuanjin', name: '玄黑夜金', description: '近黑底、暗金线、朱红点缀' },
  { id: 'qingci', name: '青瓷淡彩', description: '青灰白底、深青主色，五行淡彩更明显' },
]

export const DEFAULT_THEME: ThemeId = 'xuanzhi'
