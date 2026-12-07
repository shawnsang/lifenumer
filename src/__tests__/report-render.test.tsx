import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { StrictMode } from 'react'
import { calculateLifeNumber } from '../core/life-number'
import { getXiang } from '../core/xiang'
import { Report } from '../ui/pages/Report'
import { YaoBuildAnimation } from '../ui/components/YaoBuildAnimation'
import { ProfileView } from '../ui/components/ProfileView'
import { getSettings, hasApiKey, streamChat } from '../llm/client'
import type { AppSettings } from '../llm/types'

vi.mock('../llm/client', async () => {
  const actual = await vi.importActual<typeof import('../llm/client')>('../llm/client')
  return {
    ...actual,
    hasApiKey: vi.fn(async () => false),
    getSettings: vi.fn(async () => ({ baseUrl: '', model: '', theme: 'xuanzhi' })),
    streamChat: vi.fn(async () => {}),
  }
})

const mockedHasApiKey = vi.mocked(hasApiKey)
const mockedGetSettings = vi.mocked(getSettings)
const mockedStreamChat = vi.mocked(streamChat)

const COMPLETE_SETTINGS: AppSettings = {
  baseUrl: 'https://example.test/v1',
  model: 'test-model',
  theme: 'xuanzhi',
}

const noop = () => {}

const BIRTH = { year: 1990, month: 5, day: 15, gender: '男' as const }

/** 动画每爻间隔 */
const INTERVAL = 350

/**
 * 推进若干爻。
 *
 * 一次只放一个定时器：下一爻的定时器是在上一次重渲染后由副作用重新排的，
 * 而重渲染要等到 act 作用域收尾才发生。所以一轮 act 只能推进一爻。
 */
async function advanceYao(times: number): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      vi.advanceTimersByTime(INTERVAL)
    })
  }
}

/** 等异步的 key 检查落定，免得断言跑到状态更新之前 */
async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
  })
}

async function renderReport(year: number, month: number, day: number) {
  const result = render(
    <Report birth={{ year, month, day, gender: '男' }} onBack={noop} onOpenSettings={noop} />,
  )
  await flush()
  return result
}

function texts(container: HTMLElement, selector: string): string[] {
  return Array.from(container.querySelectorAll(selector)).map((el) => el.textContent ?? '')
}

/**
 * 除五行外的全部取象取值（含说卦传原文）。
 * 产品硬约束：取象只作大模型的知识底座，不在界面上展示。
 *
 * 五行本身允许上屏（先天/后天卦旁各标一个五行），故 element 不计入禁止集；
 * 同一卦里与五行同值的取象项（如巽卦的植物「木」）同样要排除，否则守卫会误报。
 */
function forbiddenXiangValues(n: number): string[] {
  const x = getXiang(n)
  const element = x.element.value
  const fields = [
    x.virtue,
    x.directionLater,
    x.directionEarlier,
    x.family,
    x.body,
    x.animal,
    x.plant,
    x.season,
    x.color,
  ]
  return [
    ...fields.flatMap((f) => (f ? [f.value] : [])),
    ...x.quotes,
  ].filter((v) => v !== element)
}

/**
 * 页面里出现的一切可见文本与属性值：
 * 只读 textContent 会对 aria-label、title、alt 等属性内的泄漏失明。
 */
function renderedContent(container: Element): string {
  const parts: string[] = [container.textContent ?? '']
  const walk = (el: Element) => {
    for (const attr of Array.from(el.attributes)) parts.push(attr.value)
    for (const child of Array.from(el.children)) walk(child)
  }
  walk(container)
  return parts.join('\n')
}

/** 覆盖 8 个卦数的出生日期（1900-01-01 ~ 1900-01-07 的先天/后天恰好覆盖 1–8） */
const DATES_COVERING_ALL_GUA: ReadonlyArray<readonly [number, number, number]> = [
  [1900, 1, 1],
  [1900, 1, 2],
  [1900, 1, 3],
  [1900, 1, 4],
  [1900, 1, 5],
  [1900, 1, 6],
  [1900, 1, 7],
]

beforeEach(() => {
  mockedHasApiKey.mockReset()
  mockedHasApiKey.mockResolvedValue(false)
  mockedGetSettings.mockReset()
  mockedGetSettings.mockResolvedValue(COMPLETE_SETTINGS)
  mockedStreamChat.mockReset()
  mockedStreamChat.mockResolvedValue(undefined)
})

describe('Report 渲染', () => {
  it('基本信息、组合数与卦名', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(container.querySelector('.report-meta')?.textContent).toMatch(
      /^1990年5月15日 · 男 · \d+ 周岁$/,
    )
    expect(container.querySelector('.report-number')?.textContent).toBe('63')
    expect(container.querySelector('.report-hexname')?.textContent).toBe('水火既济')
  })

  it('组合数首位先天数作上卦：1990-09-09 显示风天小畜与正确推演', async () => {
    const { container } = await renderReport(1990, 9, 9)
    expect(container.querySelector('.report-number')?.textContent).toBe('51')
    expect(container.querySelector('.report-hexname')?.textContent).toBe('风天小畜')
    expect(texts(container, '.steps li')[4]).toBe('组合数：51 → 上巽下乾 = 风天小畜')
  })

  it('先后天卦名与五行', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(texts(container, '.gua-name')).toEqual(['坎', '离'])
    expect(texts(container, '.gua-meta')).toEqual(['先天 · 水', '后天 · 火'])
  })

  it('不显示体用关系，也不重复给出组合六爻', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(container.querySelector('.gua-relation')).toBeNull()
    expect(container.querySelector('.gua-relation-text')).toBeNull()
    expect(container.querySelector('.hexagram-block')).toBeNull()
    expect(container.querySelector('.hexagram-caption')).toBeNull()
    expect(container.textContent).not.toContain('体克用')
    expect(container.textContent).not.toContain('水克火')
    // 先天、后天两卦照常显示
    expect(container.querySelectorAll('.gua-card')).toHaveLength(2)
  })

  it('推演过程默认折叠，可通过原生摘要展开完整五步', async () => {
    const { container } = await renderReport(1990, 5, 15)
    const details = container.querySelector('details')
    const summary = details?.querySelector('summary')
    const expectedLines = [
      '1 + 9 + 9 + 0 + 0 + 5 + 1 + 5 = 30',
      '先天数：30 ÷ 8 余 6 → 6（坎）',
      '归元：30 → 3',
      '后天数：3 ÷ 8 余 3 → 3（离）',
      '组合数：63 → 上坎下离 = 水火既济',
    ]

    expect(details).toBeInTheDocument()
    expect(summary).toHaveTextContent('推演过程')
    expect(details?.open).toBe(false)
    expect(texts(details!, '.steps li')).toEqual(expectedLines)

    fireEvent.click(summary!)
    expect(details?.open).toBe(true)
    expect(texts(details!, '.steps li')).toEqual(expectedLines)
  })

  it('推演过程五步（归元一步时只显示一步）', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(texts(container, '.steps li')).toEqual([
      '1 + 9 + 9 + 0 + 0 + 5 + 1 + 5 = 30',
      '先天数：30 ÷ 8 余 6 → 6（坎）',
      '归元：30 → 3',
      '后天数：3 ÷ 8 余 3 → 3（离）',
      '组合数：63 → 上坎下离 = 水火既济',
    ])
  })

  it('归元多步时显示完整过程链，余 0 作 8 不与余数叠加', async () => {
    const { container } = await renderReport(1999, 9, 29)
    expect(container.querySelector('.report-number')?.textContent).toBe('83')
    expect(container.querySelector('.report-hexname')?.textContent).toBe('地火明夷')
    expect(texts(container, '.steps li')).toEqual([
      '1 + 9 + 9 + 9 + 0 + 9 + 2 + 9 = 48',
      '先天数：48 ÷ 8 余 0 作 8 → 8（坤）',
      '归元：48 → 12 → 3',
      '后天数：3 ÷ 8 余 3 → 3（离）',
      '组合数：83 → 上坤下离 = 地火明夷',
    ])
    expect(container.textContent).not.toContain('余 0（余 0 作 8）')
  })

  it('取象字段不上屏：8 卦全覆盖，且文本与属性都不放过', async () => {
    const covered = new Set<number>()
    for (const [year, month, day] of DATES_COVERING_ALL_GUA) {
      const { container, unmount } = await renderReport(year, month, day)
      const reportContent = container.querySelector('main.report')!
      const profile = reportContent.querySelector('.profile')
      const profileContent = profile ? renderedContent(profile) : ''
      const outsideProfile = reportContent.cloneNode(true) as HTMLElement
      outsideProfile.querySelector('.profile')?.remove()
      const content = renderedContent(outsideProfile)
      const { innate, acquired } = calculateLifeNumber(year, month, day)
      covered.add(innate)
      covered.add(acquired)
      for (const n of [innate, acquired]) {
        const values = forbiddenXiangValues(n)
        // 守卫本身不能是空的，否则这条断言形同虚设
        expect(values.length).toBeGreaterThan(0)
        for (const v of values) {
          expect(content.includes(v), `${year}-${month}-${day} 卦数 ${n} 的取象「${v}」不应上屏`).toBe(
            false,
          )
        }
      }
      expect(profileContent).not.toMatch(/说卦传|汉代象数|邵雍先天|乾，健也|坤，顺也/)
      expect(profileContent).not.toMatch(/\"(?:source|quotes|virtue|family|direction|body|animal|plant|season|color)\"\s*:/)
      expect(profileContent).not.toContain('引自')
      unmount()
    }
    // 守卫必须覆盖 8 卦全覆盖，否则将来新增卦数时这条守卫会形同虚设
    expect(Array.from(covered).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('五行是允许上屏的取象项', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(texts(container, '.gua-meta')).toEqual(['先天 · 水', '后天 · 火'])
  })

  it('用 main 地标承载页面内容', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(container.querySelectorAll('main.report')).toHaveLength(1)
    expect(container.querySelectorAll('main.page')).toHaveLength(0)
  })

  it('追问对话框直接嵌在页面上，不需要先点按钮打开', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(screen.getByLabelText('追问问题')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '继续追问' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: '追问' })).toBeNull()
    // 对话区在报告正文里，不是浮在页面上的面板
    expect(container.querySelector('.report .followup')).not.toBeNull()
  })

  it('没有 API key 时显示本地画像且报告可继续追问', async () => {
    const { container } = await renderReport(1990, 5, 15)
    expect(screen.getByText(/面对复杂情形时/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去设置' })).toBeNull()
    expect(container.querySelector('.profile')?.textContent).not.toContain('还没有配置')
    expect(screen.queryByText('正在检查模型配置……')).toBeNull()
    expect(screen.getByLabelText('追问问题')).toBeInTheDocument()
    expect(mockedStreamChat).not.toHaveBeenCalled()
  })
})

/**
 * 取象守卫的边界：
 * 画像正文是大模型拿取象知识写出来的人物描述，天然会提到卦德一类词，
 * 那正是设计意图。守卫要防的是「取象数据表直接上屏」，
 * 所以这里守组件自身，不守模型生成的正文。
 */
describe('新增组件自身不引入取象数据', () => {
  const UI_SOURCES = import.meta.glob('/src/ui/components/*.tsx', {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const NEW_COMPONENTS = [
    '/src/ui/components/MarkdownBody.tsx',
    '/src/ui/components/ProfileView.tsx',
    '/src/ui/components/YaoBuildAnimation.tsx',
  ]

  it('组件不 import 取象模块', () => {
    for (const path of NEW_COMPONENTS) {
      const source = UI_SOURCES[path]
      // glob 没匹配上时这条守卫会形同虚设
      expect(source, `找不到源码 ${path}`).toBeDefined()
      expect(source).not.toMatch(/from\s+['"][^'"]*xiang[^'"]*['"]/)
    }
  })

  it('组件渲染结果里没有任何取象取值', () => {
    const { container } = render(
      <>
        <YaoBuildAnimation yao={['yang', 'yin', 'yang', 'yin', 'yang', 'yin']} intervalMs={INTERVAL} />
        <ProfileView markdown={'## 一节标题\n\n一段普通文字。'} />
      </>,
    )
    const content = renderedContent(container)
    for (let n = 1; n <= 8; n += 1) {
      for (const v of forbiddenXiangValues(n)) {
        expect(content.includes(v), `卦数 ${n} 的取象「${v}」不应上屏`).toBe(false)
      }
    }
  })
})

describe('画像生成的时序', () => {
  it('严格模式下只发起一次画像请求', async () => {
    vi.useFakeTimers()
    mockedHasApiKey.mockResolvedValue(true)
    mockedGetSettings.mockResolvedValue(COMPLETE_SETTINGS)
    mockedStreamChat.mockImplementation(async () => {})
    render(
      <StrictMode>
        <Report birth={BIRTH} onBack={noop} onOpenSettings={noop} />
      </StrictMode>,
    )
    await flush()
    // 严格模式下副作用会跑两遍（前提），但请求只应发一次
    expect(mockedHasApiKey).toHaveBeenCalledTimes(2)
    expect(mockedStreamChat).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('流式先结束、动画还在播：动画播完后显示完整画像', async () => {
    vi.useFakeTimers()
    mockedHasApiKey.mockResolvedValue(true)
    mockedGetSettings.mockResolvedValue(COMPLETE_SETTINGS)
    mockedStreamChat.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('## 核心性格\n\n外柔内刚。')
      callbacks.onDone()
    })
    const { container } = render(
      <Report birth={BIRTH} onBack={noop} onOpenSettings={noop} />,
    )
    await flush()
    // 动画还在播，画像先不显示
    expect(screen.getByTestId('yao-count')).toBeInTheDocument()
    expect(container.querySelector('.profile')).toBeNull()
    await advanceYao(6)
    expect(screen.queryByTestId('yao-count')).toBeNull()
    expect(screen.getByText('外柔内刚。')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('动画先结束、流式还在跑：显示已到达的部分文本与「正在写……」', async () => {
    vi.useFakeTimers()
    mockedHasApiKey.mockResolvedValue(true)
    mockedGetSettings.mockResolvedValue(COMPLETE_SETTINGS)
    mockedStreamChat.mockImplementation(async (_request, callbacks) => {
      // 只给一段内容，不结束：流还在跑
      callbacks.onChunk('已经写好的一段。')
    })
    render(<Report birth={BIRTH} onBack={noop} onOpenSettings={noop} />)
    await flush()
    await advanceYao(6)
    expect(screen.getByText('已经写好的一段。')).toBeInTheDocument()
    expect(screen.getByText('正在写……')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('流式出错：显示错误与「重新生成」，重新生成不重播动画', async () => {
    vi.useFakeTimers()
    mockedHasApiKey.mockResolvedValue(true)
    mockedGetSettings.mockResolvedValue(COMPLETE_SETTINGS)
    mockedStreamChat.mockImplementation(async (_request, callbacks) => {
      callbacks.onError('网络中断')
    })
    render(<Report birth={BIRTH} onBack={noop} onOpenSettings={noop} />)
    await flush()
    await advanceYao(6)
    expect(screen.getByText('网络中断')).toBeInTheDocument()
    expect(screen.queryByTestId('yao-count')).toBeNull()
    const before = mockedStreamChat.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: '重新生成' }))
    expect(mockedStreamChat.mock.calls.length).toBe(before + 1)
    // 重新生成只重来流，不重播动画
    expect(screen.queryByTestId('yao-count')).toBeNull()
    vi.useRealTimers()
  })
})
