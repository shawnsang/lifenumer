/**
 * 追问回答区的布局守卫。
 *
 * 产品要求：追问的回答直接排在页面上，不套卡片外框，也不做内层滚动。
 * 这两条很容易在改样式时被无意加回来，所以用源码级守卫盯着。
 */

/** 取出样式表里命中某个选择器的规则块 */
function rulesFor(css: string, selector: RegExp): string[] {
  return css
    .split('}')
    .map((block) => `${block}}`)
    .filter((block) => selector.test(block))
}

/**
 * 找出追问回答区里不该出现的布局写法。
 *
 * 返回违规描述列表，空数组表示通过。
 */
export function findFollowupLayoutViolations(css: string): string[] {
  const violations: string[] = []

  // 回答区整体：不能限高、不能自己滚动
  for (const rule of rulesFor(css, /\.followup-log\b/)) {
    if (/max-height/.test(rule)) violations.push('追问回答区不应限制最大高度')
    if (/overflow/.test(rule)) violations.push('追问回答区不应出现内层滚动')
  }

  // 提问：不再用带边框、底色的气泡
  for (const rule of rulesFor(css, /\.followup-q\b/)) {
    if (/border\s*:/.test(rule)) violations.push('追问提问不应带边框外框')
    if (/background\s*:/.test(rule)) violations.push('追问提问不应带底色外框')
  }

  return violations
}
