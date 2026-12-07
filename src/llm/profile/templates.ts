/**
 * 提示词里的模板文案：结构标签、拼装提示语、请求指令。
 * 这些都是会被用户看到的措辞，改写一律在这里改，
 * prompts.ts 只负责引用与拼装，不在自己这里写任何中文内容字符串。
 *
 * 模板里的 {name} 是占位符，由 prompts.ts 在拼装时替换成数据文件里的内容。
 */

/** 规则分组标题模板：{title} 是规则分组标题 */
export const PROMPT_GROUP_HEADING_TEMPLATE = '【{title}】'

/** 输出结构块里一行小节清单的模板：{index} 序号、{title} 小节标题、{guide} 写作要求 */
export const PROMPT_SECTION_LINE_TEMPLATE = '{index}. {title}：{guide}'

/** 输出结构块的标题 */
export const PROMPT_OUTPUT_HEADING = '【输出结构】'

/** 输出结构块里的顺序提示语：不适用的小节整节省略 */
export const PROMPT_SECTION_ORDER_HINT =
  '按下列顺序写出适用的小节，标题一字不改；不适用的小节整节省略，不要写空标题：'

/**
 * 输出结构块的整体骨架：
 * {heading} 块标题、{format} 输出格式句、{hint} 顺序提示语、{sections} 小节清单
 */
export const PROMPT_OUTPUT_BLOCK_TEMPLATE = '{heading}\n{format}\n{hint}\n{sections}'

/** 画像请求里那条 user 消息的指令 */
export const PROFILE_REQUEST_INSTRUCTION = '请依据以下资料解读卦象，写出人物画像。'

/** 追问请求里上下文那条 user 消息的指令 */
export const FOLLOWUP_CONTEXT_INSTRUCTION = '以下是本次解读的资料，后续问题请基于它们作答。'

/** 追问请求里已写画像的标签 */
export const PROFILE_DRAFT_LABEL = '【已写画像】'
