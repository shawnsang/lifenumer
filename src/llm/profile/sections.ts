/**
 * 画像输出结构。每个小节一条定义：稳定标识、模型要写的二级标题、写作要求。
 * 以后加节、改写法、改顺序，都只改这个文件。
 */
export interface ProfileSectionDef {
  /** 稳定标识，界面与测试用，不随标题改写而变 */
  key: string
  /** 模型输出里使用的二级标题文本 */
  title: string
  /** 这一节写什么、怎么写 */
  guide: string
}

export const PROFILE_SECTIONS: ProfileSectionDef[] = [
  { key: 'summary', title: '一句话画像', guide: '用一句话概括这个人，不超过 40 字。' },
  { key: 'personality', title: '核心性格', guide: '写两到三个最突出的性格特点，并说明分别来自哪条取象。' },
  { key: 'strengths', title: '优势', guide: '写一到三条自然具备的优势。' },
  { key: 'challenges', title: '挑战', guide: '写一到两条容易卡住的地方，只做性格层面的提醒，不做诊断。' },
  { key: 'career', title: '事业', guide: '写适合的方向与做事方式。' },
  { key: 'relationship', title: '感情与家庭', guide: '写相处方式与家庭角色，不做性别刻板推断。' },
  { key: 'body', title: '身体', guide: '写体质倾向与生活提醒，不做医疗判断。' },
  { key: 'direction', title: '方位与时令', guide: '写方位与时令带来的处境提示。' },
  { key: 'advice', title: '当下建议', guide: '结合当事人的年龄与性别，写两到三条现在就能做的具体建议。' },
]

/** 小节标题顺序，模型输出必须按这个顺序 */
export const PROFILE_SECTION_TITLES: string[] = PROFILE_SECTIONS.map((s) => s.title)
