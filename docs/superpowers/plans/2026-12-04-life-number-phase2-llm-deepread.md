> **规范更新（2026-12-05）**：本计划保留当时的任务记录与验收结果；其中组合数解卦方向旧约定已被 [`docs/superpowers/specs/2026-12-05-report-hexagram-and-local-profile-design.md`](../specs/2026-12-05-report-hexagram-and-local-profile-design.md) 取代。后续实现与规范以该设计为当前权威。

# 生命数字本地应用 · 阶段二：模型接入与深读 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让本地应用接上大模型：本地算完数字与卦象后，由 Rust 侧代理调用 OpenAI 兼容接口流式生成人物画像，支持对话式追问深读，API key 存系统钥匙串、接口地址与主题持久化。

**Architecture:** 前端只做「组装上下文 + 渲染流式文本」，模型调用全部走 Rust 侧代理（`src-tauri/src/llm/`），API key 永远不进 WebView 的 JS 环境。Rust 侧用 `reqwest` 发请求、用自写 SSE 解析器把增量文本通过 Tauri 事件 `llm://chunk` / `llm://done` / `llm://error` 推回前端。非敏感设置（接口地址、模型名、主题）走 `tauri-plugin-store` 持久化，API key 走 `keyring`（桌面）与 `keyring-core` + `android-native-keyring-store`（Android）。

**Tech Stack:** Tauri 2.13、React 19、TypeScript、Vite、Vitest、Rust 1.95；Rust 侧 `reqwest 0.12`（rustls-tls，ring 后端）、`futures-util 0.3`、`serde`/`serde_json`、`keyring 4.2`、`keyring-core 1.1`、`android-native-keyring-store 2.0`、`tauri-plugin-store 2.5.1`。

> **修订记录（2026-12-04）**：按用户要求「取象信息、用户画像等分类保存到文件、以代码形式管理，不直接写进提示词」，原 Task 1（画像上下文与系统提示词）重写为 **Task 1：内容文件化与提示词组装**：取象数据按维度拆到 `src/core/xiang/` 下的分类文件，画像输出结构与写作规则落到 `src/llm/profile/`，`prompts.ts` 只做拼接。Task 2、Task 8 的接口说明同步补充，其余任务不变。

## Global Constraints

以下要求来自设计文档 `docs/superpowers/specs/2026-12-04-life-number-app-design.md` 与阶段一收口结论，每个任务都隐含包含：

- **计算公式（不得改动）**：先天数 = 出生日期各位数字之和 % 8，余 0 作 8；后天数 = 数字和反复相加到个位（归元数）后 % 8，余 0 作 8；组合数 = 先天数与后天数拼成的两位字符串；年龄 = 周岁，未过生日减 1。
- **组合数解卦**：先天数作下卦（内卦），后天数作上卦（外卦）。
- **取象数据只作大模型知识底座，绝对不在界面上展示**：阶段二界面依旧只允许出现卦名、卦象、五行，以及「基本信息 + 数字与卦象 + 画像正文」。方位、卦德、家庭、身体、动物、植物、时令、色、说卦传原文，只能出现在送给模型的上下文文本里，不得出现在任何 DOM 文本、`aria-label`、`title`、`placeholder` 里。`src/core/context.ts` 与 `src/llm/` 属模型侧，**不在**界面取象守卫的扫描范围内；`src/ui/` 全部在扫描范围内。
- **内容文件化（用户明确要求）**：取象知识、画像输出结构、写作规则都要**分类保存到独立代码文件**里，以代码形式管理，方便以后持续优化、丰富、修改。提示词只允许由这些数据文件拼装而成，**不得把具体内容写死在提示词字符串或逻辑代码里**。拆成什么维度、放在哪个目录由 Task 1 决定，后续任务一律沿用，不得另起一套。
- **不做年龄阶段模型**：年龄只作为事实交给模型与显示，不参与阶段划分。
- **卦象一律用 SVG 线条绘制**，爻自下而上排列；禁止使用 ☰☱☲☳☴☵☶☷ 这类字符。
- **字体栈**：`"Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif`。
- **移动优先**：基准宽度 375px，单列布局，触控目标不小于 44px，正文 15px，辅助文字不小于 12px。
- **界面文案全部中文**，代码注释用中文，TypeScript 严格模式，**不得使用 `any`**。
- **平台**：Windows、macOS、Android；代码不得写死平台，iOS 后续可直接接入。
- **不缓存测算结果与对话记录**：API key 与设置属于配置项，可以持久化；测算结果、画像正文、对话历史一律只在内存里，退出即失。
- **每个任务结束做一次本地提交**。推送到 GitHub 由执行方在任务验收通过后统一进行，子智能体不执行 `git push`。
- **不新增前端运行时依赖**：Markdown 分节、行内加粗、追问历史裁剪全部自己写纯 TypeScript，不引入 marked / react-markdown 等库。

## 已核实的依赖事实（写代码时直接引用，不要再猜版本）

| 依赖 | 版本 | 关键事实 |
|---|---|---|
| `tauri` | 2.13 | 事件发送用 `use tauri::Emitter;` 的 `app.emit(event, payload)`；命令用 `tauri::generate_handler![]` 注册；后台任务用 `tauri::async_runtime::spawn` |
| `reqwest` | 0.12 | feature 组合：`json`、`stream`、`rustls-tls`、`http2`、`charset`；流式用 `response.bytes_stream()`（需 `futures_util::StreamExt`）。**不要写 `rustls` feature**（0.13 走 aws-lc-rs，构建要 cmake/nasm） |
| `futures-util` | 0.3.34 | 只用 `StreamExt` |
| `keyring` | 4.2 | feature `v1` 提供 `keyring::v1::Entry`；**在 Android 上 `v1` 一定失败**（返回 `Error::Invalid("platform", ...)`），且 `v1` 会拉入 zbus/apple/windows 三个后端，故只能作为非 Android 平台依赖 |
| `keyring-core` | 1.1 | `set_default_store(Arc<CredentialStore>)`、`Entry::new(service, user)`、`set_password` / `get_password` / `delete_credential`；`Error::NoEntry` 表示条目不存在 |
| `android-native-keyring-store` | 2.0 | `Store::new() -> Result<Arc<Store>>`，依赖 `ndk-context` 已被初始化；tao 0.38 在 Android Activity `onCreate` 里调用了 `ndk_context::initialize_android_context`，所以 Tauri 命令运行时 `ndk-context` 一定已就绪 |
| `tauri-plugin-store` | 2.5.1 | Rust 侧 `use tauri_plugin_store::StoreExt;` → `app.store("settings.json")`；`Store::set/get/save`；**必须**在 `tauri::Builder` 上 `.plugin(tauri_plugin_store::Builder::default().build())` |
| `@tauri-apps/api` | 2.13 | 前端已装；`invoke` 来自 `@tauri-apps/api/core`，`listen` 来自 `@tauri-apps/api/event` |

**Cargo.toml 目标平台依赖写法（Android 钥匙串专用，必须按此分平台声明）**：

```toml
[target.'cfg(not(target_os = "android"))'.dependencies]
keyring = { version = "4.2", features = ["v1"] }

[target.'cfg(target_os = "android")'.dependencies]
android-native-keyring-store = "2.0"
```

`keyring-core = "1.1"` 是全平台公共依赖。

## 本阶段的接口总览（后续任务一律按此命名，不得另起名字）

**Rust 命令**（前端用 `invoke` 调用，参数一律 camelCase）：

| 命令 | 参数 | 返回 | 说明 |
|---|---|---|---|
| `get_settings` | 无 | `{ baseUrl, model, theme }` | 读应用配置存储，缺省返回 `{ baseUrl: "", model: "", theme: "xuanzhi" }` |
| `save_settings` | `{ settings: { baseUrl, model, theme } }` | `null` | 写应用配置存储；校验规则见 Task 3 |
| `set_api_key` | `{ key: string }` | `null` | 写入系统钥匙串 |
| `clear_api_key` | 无 | `null` | 清除系统钥匙串里的 key |
| `has_api_key` | 无 | `boolean` | 钥匙串里是否已有 key |
| `test_connection` | 无 | `string` | 发一条最短请求验证配置，成功返回「连接正常」 |
| `chat_stream` | `{ request: { requestId, messages, model } }` | `string`（回显 requestId） | 立即返回，请求在后台跑，结果通过事件推送 |

**Rust 事件**（payload 一律是对象，且必须带 `requestId`）：

| 事件 | payload | 说明 |
|---|---|---|
| `llm://chunk` | `{ requestId: string, text: string }` | 增量文本 |
| `llm://done` | `{ requestId: string }` | 正常结束 |
| `llm://error` | `{ requestId: string, message: string }` | 出错，中文提示 |

**requestId 由前端生成并随命令传入**：这样前端可以先注册事件监听再 invoke，不会漏掉第一个 chunk。

**Rust 的 `ChatMessage`** 定义在 `src-tauri/src/llm/request.rs`，字段 `role` / `content`，与前端 `src/llm/types.ts` 的 `ChatMessage` 一一对应。

**前端内容文件（Task 1 建立，后续任务只读不改结构）**：

| 文件 | 内容 | 谁可以改 |
|---|---|---|
| `src/core/xiang/types.ts` | `GuaXiang` 等四个类型 | 几乎不改 |
| `src/core/xiang/sources.ts` | 三个出处常量 | 几乎不改 |
| `src/core/xiang/labels.ts` | 取象维度的中文标签与顺序 | 加维度时改 |
| `src/core/xiang/virtue.ts` 等十一个维度文件 | 每个维度一张表 + 出处 | 内容优化时改 |
| `src/core/xiang/index.ts` | 组装 `XIANG` 与 `getXiang` | 几乎不改 |
| `src/core/context-structure.ts` | 上下文七个小节标题 | 加小节时改 |
| `src/llm/profile/sections.ts` | 画像九个小节的标题与写作要求 | 加节、改写法时改 |
| `src/llm/profile/rules.ts` | 依据边界、语气、禁区等规则条目 | 改规则时改 |
| `src/llm/profile/format.ts` | 角色句与输出格式句 | 改措辞时改 |
| `src/llm/profile/templates.ts` | 结构标签、拼装提示语、请求指令等模板文案 | 改措辞时改 |
| `src/llm/prompts.ts` | **只做拼接**，不写具体内容 | 几乎不改 |

---

### Task 1: 内容文件化与提示词组装

**为什么是这个任务**：用户要求「取象信息、用户画像等分类保存到文件、以代码形式管理，方便以后不断优化、丰富、修改，不要直接写到提示词里造成臃肿」。本任务把阶段一遗留的 `src/core/xiang.ts` 单一大表拆成按维度分类的文件，把画像输出结构与写作规则抽成独立数据文件，`prompts.ts` 只负责拼接，不再把内容写死在字符串常量里。

**Files:**
- Delete: `src/core/xiang.ts`（改为目录，公开入口仍是 `src/core/xiang/index.ts`，既有 `import { getXiang } from '../core/xiang'` 不用改）
- Create: `src/core/xiang/types.ts`
- Create: `src/core/xiang/sources.ts`
- Create: `src/core/xiang/labels.ts`
- Create: `src/core/xiang/virtue.ts`
- Create: `src/core/xiang/element.ts`
- Create: `src/core/xiang/direction.ts`
- Create: `src/core/xiang/family.ts`
- Create: `src/core/xiang/body.ts`
- Create: `src/core/xiang/animal.ts`
- Create: `src/core/xiang/plant.ts`
- Create: `src/core/xiang/season.ts`
- Create: `src/core/xiang/color.ts`
- Create: `src/core/xiang/quotes.ts`
- Create: `src/core/xiang/index.ts`
- Create: `src/core/context-structure.ts`
- Create: `src/core/context.ts`
- Create: `src/llm/profile/sections.ts`
- Create: `src/llm/profile/rules.ts`
- Create: `src/llm/profile/templates.ts`
- Create: `src/llm/profile/index.ts`
- Create: `src/llm/types.ts`
- Create: `src/llm/prompts.ts`
- Create: `src/__tests__/xiang-files.test.ts`
- Create: `src/__tests__/profile-content.test.ts`
- Create: `src/__tests__/context.test.ts`
- Create: `src/__tests__/prompts.test.ts`

**Interfaces:**
- Consumes: `src/core/life-number.ts` 的 `LifeNumberResult`、`src/core/wuxing.ts` 的 `Wuxing` 与 `WuxingRelation`、`src/core/hexagrams.ts` 的 `Hexagram`（阶段一已有）
- Produces:
  - `src/core/xiang/types.ts`：`Source`、`XiangField`、`WuxingField`、`GuaXiang`（四个类型原样搬过来，字段与含义不变）
  - `src/core/xiang/sources.ts`：`SOURCE_SHUO_GUA`、`SOURCE_HAN_DAI`、`SOURCE_SHAO_YONG` 三个出处常量
  - `src/core/xiang/labels.ts`：`XiangFieldLabel { key: Exclude<keyof GuaXiang, 'quotes'>; label: string }`、`XIANG_FIELD_LABELS: readonly XiangFieldLabel[]`（`as const satisfies`，顺序有编译期约束）
  - `src/core/xiang/virtue.ts`：`VIRTUE: Record<number, string>`、`VIRTUE_SOURCE: Source`
  - `src/core/xiang/element.ts`：`ELEMENT: Record<number, Wuxing>`、`ELEMENT_SOURCE: Source`
  - `src/core/xiang/direction.ts`：`DIRECTION_LATER: Record<number, string>`、`DIRECTION_LATER_SOURCE: Source`、`DIRECTION_EARLIER: Record<number, string>`、`DIRECTION_EARLIER_SOURCE: Source`
  - `src/core/xiang/family.ts`：`FAMILY: Record<number, string>`、`FAMILY_SOURCE: Source`
  - `src/core/xiang/body.ts`：`BODY: Record<number, string>`、`BODY_SOURCE: Source`
  - `src/core/xiang/animal.ts`：`ANIMAL: Record<number, string>`、`ANIMAL_SOURCE: Source`
  - `src/core/xiang/plant.ts`：`PLANT: Record<number, string>`、`PLANT_SOURCE: Source`
  - `src/core/xiang/season.ts`：`SEASON: Record<number, string>`、`SEASON_SOURCE: Source`
  - `src/core/xiang/color.ts`：`COLOR: Record<number, string | null>`、`COLOR_SOURCE: Source`
  - `src/core/xiang/quotes.ts`：`QUOTES: Record<number, string[]>`
  - `src/core/xiang/index.ts`：`XIANG: Record<number, GuaXiang>`、`getXiang(n: number): GuaXiang`，并重新导出上面四个类型
  - `src/core/context-structure.ts`：`CONTEXT_SECTION: { basic; derivation; innate; acquired; relation; combined; quotes }`（七个上下文小节的标题数据）
  - `src/core/context.ts`：`ContextInput`、`ContextSection { title: string; body: string }`、`buildContextSections(input: ContextInput): ContextSection[]`、`buildProfileContext(input: ContextInput): string`
  - `src/llm/profile/sections.ts`：`ProfileSectionDef { key: string; title: string; guide: string }`、`PROFILE_SECTIONS: ProfileSectionDef[]`、`PROFILE_SECTION_TITLES: string[]`
  - `src/llm/profile/rules.ts`：`ProfileRuleGroup { title: string; items: string[] }`、`PROFILE_RULE_GROUPS: ProfileRuleGroup[]`
  - `src/llm/profile/templates.ts`：`PROMPT_GROUP_HEADING_TEMPLATE`、`PROMPT_SECTION_LINE_TEMPLATE`、`PROMPT_OUTPUT_HEADING`、`PROMPT_SECTION_ORDER_HINT`、`PROMPT_OUTPUT_BLOCK_TEMPLATE`、`PROFILE_REQUEST_INSTRUCTION`、`FOLLOWUP_CONTEXT_INSTRUCTION`、`PROFILE_DRAFT_LABEL`（模板文案也是内容，放数据文件；模板里用 `{name}` 占位符）
  - `src/llm/profile/index.ts`：重新导出上面四个模块
  - `src/llm/types.ts`：`ChatRole`、`ChatMessage`、`AppSettings`、`ChatRequestPayload`
  - `src/llm/profile/format.ts`：`PROMPT_ROLE: string`、`PROMPT_OUTPUT_FORMAT: string`（角色句与格式句同样属内容，放数据文件）
  - `src/llm/prompts.ts`：`buildSystemPrompt(): string`、`SYSTEM_PROMPT: string`（只做拼接，不含任何具体文案；`PROMPT_ROLE` / `PROMPT_OUTPUT_FORMAT` 仅转发导出）、`buildProfileMessages(contextText: string): ChatMessage[]`、`buildFollowUpMessages(opts): ChatMessage[]`、`trimHistory(history: ChatMessage[], maxRounds?: number): ChatMessage[]`

**基线说明**：仓库里已经有一版按旧结构写的 `src/core/context.ts`、`src/llm/types.ts`、`src/llm/prompts.ts` 与两个测试文件。本任务是在它们之上做重构：内容搬到数据文件，`prompts.ts` 只留拼接逻辑。既有测试 `src/__tests__/xiang.test.ts`、`src/__tests__/xiang-golden.test.ts`、`src/__tests__/report-render.test.tsx` 必须继续通过。

- [ ] **Step 1: 写失败测试 `src/__tests__/xiang-files.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { getXiang, XIANG } from '../core/xiang'
import { VIRTUE } from '../core/xiang/virtue'
import { ELEMENT } from '../core/xiang/element'
import { DIRECTION_EARLIER, DIRECTION_LATER } from '../core/xiang/direction'
import { FAMILY } from '../core/xiang/family'
import { BODY } from '../core/xiang/body'
import { ANIMAL } from '../core/xiang/animal'
import { PLANT } from '../core/xiang/plant'
import { SEASON } from '../core/xiang/season'
import { COLOR } from '../core/xiang/color'
import { QUOTES } from '../core/xiang/quotes'
import { XIANG_FIELD_LABELS } from '../core/xiang/labels'

/** 拆分前的八卦取象真值：拆文件只能改结构，不能改内容 */
const TRUTH: Record<
  number,
  {
    virtue: string
    element: string
    later: string
    earlier: string
    family: string
    body: string
    animal: string
    plant: string
    season: string
    color: string | null
  }
> = {
  1: { virtue: '健', element: '金', later: '西北', earlier: '南', family: '父', body: '首', animal: '马', plant: '木果', season: '立冬', color: '大赤' },
  2: { virtue: '悦', element: '金', later: '正西', earlier: '东南', family: '少女', body: '口', animal: '羊', plant: '泽、巫、口舌', season: '秋分', color: null },
  3: { virtue: '丽', element: '火', later: '正南', earlier: '正东', family: '中女', body: '目', animal: '雉、鳖、蟹、龟', plant: '科上槁', season: '夏至', color: null },
  4: { virtue: '动', element: '木', later: '正东', earlier: '东北', family: '长男', body: '足', animal: '龙', plant: '苍筤竹、萑苇', season: '春分', color: '玄黄' },
  5: { virtue: '入', element: '木', later: '东南', earlier: '西南', family: '长女', body: '股', animal: '鸡', plant: '木', season: '立夏', color: '白' },
  6: { virtue: '陷', element: '水', later: '正北', earlier: '正西', family: '中男', body: '耳', animal: '豕', plant: '沟渎、弓轮', season: '冬至', color: '赤' },
  7: { virtue: '止', element: '土', later: '东北', earlier: '西北', family: '少男', body: '手', animal: '狗、鼠', plant: '果蓏、坚多节之木', season: '立春', color: null },
  8: { virtue: '顺', element: '土', later: '西南', earlier: '正北', family: '母', body: '腹', animal: '牛', plant: '布、釜、大舆', season: '立秋', color: '黑' },
}

describe('取象分类文件', () => {
  it('八卦十个维度的值与拆分前完全一致', () => {
    for (let n = 1; n <= 8; n += 1) {
      const t = TRUTH[n]
      const x = getXiang(n)
      expect(x.virtue.value).toBe(t.virtue)
      expect(x.element.value).toBe(t.element)
      expect(x.directionLater.value).toBe(t.later)
      expect(x.directionEarlier.value).toBe(t.earlier)
      expect(x.family.value).toBe(t.family)
      expect(x.body.value).toBe(t.body)
      expect(x.animal.value).toBe(t.animal)
      expect(x.plant.value).toBe(t.plant)
      expect(x.season.value).toBe(t.season)
      expect(x.color === null ? null : x.color.value).toBe(t.color)
    }
  })

  it('每个维度文件独立导出自己的数据', () => {
    expect(VIRTUE[1]).toBe('健')
    expect(ELEMENT[6]).toBe('水')
    expect(DIRECTION_LATER[3]).toBe('正南')
    expect(DIRECTION_EARLIER[1]).toBe('南')
    expect(FAMILY[8]).toBe('母')
    expect(BODY[4]).toBe('足')
    expect(ANIMAL[4]).toBe('龙')
    expect(PLANT[3]).toBe('科上槁')
    expect(SEASON[2]).toBe('秋分')
    expect(COLOR[2]).toBeNull()
    expect(QUOTES[1]).toHaveLength(5)
  })

  it('组装后各维度出处标注正确', () => {
    const x = getXiang(1)
    expect(x.virtue.source).toBe('说卦传')
    expect(x.family.source).toBe('说卦传')
    expect(x.body.source).toBe('说卦传')
    expect(x.element.source).toBe('汉代象数')
    expect(x.season.source).toBe('汉代象数')
    expect(x.directionEarlier.source).toBe('邵雍先天')
  })

  it('维度标签表覆盖九个必显维度并带色', () => {
    expect(XIANG_FIELD_LABELS.map((l) => l.key)).toEqual([
      'virtue',
      'element',
      'directionLater',
      'directionEarlier',
      'family',
      'body',
      'animal',
      'plant',
      'season',
      'color',
    ])
  })

  it('越界取象抛错', () => {
    expect(() => getXiang(9)).toThrow()
  })

  it('八卦齐全', () => {
    expect(Object.keys(XIANG)).toHaveLength(8)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/xiang-files.test.ts`
Expected: FAIL，报 `Failed to resolve import "../core/xiang/virtue"`

- [ ] **Step 3: 实现 `src/core/xiang/` 分类文件**

`src/core/xiang/types.ts`：

```ts
import type { Wuxing } from '../wuxing'

/** 出处标注：说卦传原文、汉代象数、邵雍先天图 */
export type Source = '说卦传' | '汉代象数' | '邵雍先天'

export interface XiangField {
  value: string
  source: Source
}

/** 五行字段：取值收紧为 Wuxing 联合类型，写错在编译期报错 */
export interface WuxingField {
  value: Wuxing
  source: Source
}

export interface GuaXiang {
  /** 卦德 */
  virtue: XiangField
  /** 五行 */
  element: WuxingField
  /** 后天方位（文王八卦） */
  directionLater: XiangField
  /** 先天方位（邵雍先天图） */
  directionEarlier: XiangField
  /** 家庭角色 */
  family: XiangField
  /** 身体部位 */
  body: XiangField
  /** 动物 */
  animal: XiangField
  /** 植物与物 */
  plant: XiangField
  /** 时令 */
  season: XiangField
  /** 颜色，说卦传未给则为空 */
  color: XiangField | null
  /** 说卦传原文 */
  quotes: string[]
}
```

`src/core/xiang/sources.ts`：

```ts
import type { Source } from './types'

/** 《说卦传》原文 */
export const SOURCE_SHUO_GUA: Source = '说卦传'
/** 汉代象数（卦气说）：五行与节气出自此处，非《说卦传》原文 */
export const SOURCE_HAN_DAI: Source = '汉代象数'
/** 北宋邵雍先天图所定的先天方位，非伏羲所定 */
export const SOURCE_SHAO_YONG: Source = '邵雍先天'
```

`src/core/xiang/labels.ts`：

```ts
import type { GuaXiang } from './types'

/** 取象维度键：不含原文列表（原文单独成节，不进维度表） */
export type XiangFieldKey = Exclude<keyof GuaXiang, 'quotes'>

export interface XiangFieldLabel {
  key: XiangFieldKey
  label: string
}

/**
 * 取象维度在送给模型的上下文里的中文标签与顺序。
 * 以后增删维度，只改这个数组，context.ts 的组装会自动跟上。
 */
export const XIANG_FIELD_LABELS = [
  { key: 'virtue', label: '卦德' },
  { key: 'element', label: '五行' },
  { key: 'directionLater', label: '后天方位' },
  { key: 'directionEarlier', label: '先天方位' },
  { key: 'family', label: '家庭' },
  { key: 'body', label: '身体' },
  { key: 'animal', label: '动物' },
  { key: 'plant', label: '植物与物' },
  { key: 'season', label: '时令' },
  { key: 'color', label: '色' },
] as const satisfies readonly XiangFieldLabel[]
```

`src/core/xiang/virtue.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const VIRTUE_SOURCE: Source = SOURCE_SHUO_GUA

/** 卦德：乾健、兑悦、离丽、震动、巽入、坎陷、艮止、坤顺 */
export const VIRTUE: Record<number, string> = Object.freeze({
  1: '健',
  2: '悦',
  3: '丽',
  4: '动',
  5: '入',
  6: '陷',
  7: '止',
  8: '顺',
})
```

`src/core/xiang/element.ts`：

```ts
import type { Wuxing } from '../wuxing'
import { SOURCE_HAN_DAI } from './sources'
import type { Source } from './types'

/** 五行出自汉代卦气说，非《说卦传》原文 */
export const ELEMENT_SOURCE: Source = SOURCE_HAN_DAI

export const ELEMENT: Record<number, Wuxing> = Object.freeze({
  1: '金',
  2: '金',
  3: '火',
  4: '木',
  5: '木',
  6: '水',
  7: '土',
  8: '土',
})
```

`src/core/xiang/direction.ts`：

```ts
import { SOURCE_SHAO_YONG, SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

/** 后天方位（文王八卦）：依《说卦传》第五章，个别方位据孔颖达疏与郑玄注补全 */
export const DIRECTION_LATER_SOURCE: Source = SOURCE_SHUO_GUA
/** 先天方位出自北宋邵雍先天图，非伏羲所定 */
export const DIRECTION_EARLIER_SOURCE: Source = SOURCE_SHAO_YONG

export const DIRECTION_LATER: Record<number, string> = Object.freeze({
  1: '西北',
  2: '正西',
  3: '正南',
  4: '正东',
  5: '东南',
  6: '正北',
  7: '东北',
  8: '西南',
})

export const DIRECTION_EARLIER: Record<number, string> = Object.freeze({
  1: '南',
  2: '东南',
  3: '正东',
  4: '东北',
  5: '西南',
  6: '正西',
  7: '西北',
  8: '正北',
})
```

`src/core/xiang/family.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const FAMILY_SOURCE: Source = SOURCE_SHUO_GUA

/** 家庭角色 */
export const FAMILY: Record<number, string> = Object.freeze({
  1: '父',
  2: '少女',
  3: '中女',
  4: '长男',
  5: '长女',
  6: '中男',
  7: '少男',
  8: '母',
})
```

`src/core/xiang/body.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const BODY_SOURCE: Source = SOURCE_SHUO_GUA

/** 身体部位 */
export const BODY: Record<number, string> = Object.freeze({
  1: '首',
  2: '口',
  3: '目',
  4: '足',
  5: '股',
  6: '耳',
  7: '手',
  8: '腹',
})
```

`src/core/xiang/animal.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const ANIMAL_SOURCE: Source = SOURCE_SHUO_GUA

/** 动物 */
export const ANIMAL: Record<number, string> = Object.freeze({
  1: '马',
  2: '羊',
  3: '雉、鳖、蟹、龟',
  4: '龙',
  5: '鸡',
  6: '豕',
  7: '狗、鼠',
  8: '牛',
})
```

`src/core/xiang/plant.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const PLANT_SOURCE: Source = SOURCE_SHUO_GUA

/** 植物与物：「果蓏」据《周易正义》本，ctext 系本作「果苽」 */
export const PLANT: Record<number, string> = Object.freeze({
  1: '木果',
  2: '泽、巫、口舌',
  3: '科上槁',
  4: '苍筤竹、萑苇',
  5: '木',
  6: '沟渎、弓轮',
  7: '果蓏、坚多节之木',
  8: '布、釜、大舆',
})
```

`src/core/xiang/season.ts`：

```ts
import { SOURCE_HAN_DAI } from './sources'
import type { Source } from './types'

/** 节气配属出自汉代卦气说，非《说卦传》原文 */
export const SEASON_SOURCE: Source = SOURCE_HAN_DAI

export const SEASON: Record<number, string> = Object.freeze({
  1: '立冬',
  2: '秋分',
  3: '夏至',
  4: '春分',
  5: '立夏',
  6: '冬至',
  7: '立春',
  8: '立秋',
})
```

`src/core/xiang/color.ts`：

```ts
import { SOURCE_SHUO_GUA } from './sources'
import type { Source } from './types'

export const COLOR_SOURCE: Source = SOURCE_SHUO_GUA

/** 颜色：《说卦传》未给色的卦记 null */
export const COLOR: Record<number, string | null> = Object.freeze({
  1: '大赤',
  2: null,
  3: null,
  4: '玄黄',
  5: '白',
  6: '赤',
  7: null,
  8: '黑',
})
```

`src/core/xiang/quotes.ts`：

```ts
/**
 * 《说卦传》原文条目。每卦五条：卦德、象列举、身体、动物、家人关系。
 *
 * 底本与用字说明：
 * 1. 引述文本做了「於 → 于」的规范化，底本自身用字不统一，本表统一取「于」，
 *    只动这一个字，不改其余字词与语序；
 * 2. 后天方位取通行文王八卦方位用语，与原文「震东方也」等表述用字不同，
 *    属归并后的规范写法；
 * 3. 「果蓏」取《周易正义》本用字，ctext 系本作「果苽」，两处并存；
 * 4. 兑的「正西」出自孔颖达疏，坤的方位据郑玄注「坤不言方者」与后天卦位框架补全。
 */
export const QUOTES: Record<number, string[]> = Object.freeze({
  1: [
    '乾，健也。',
    '乾为天、为圜、为君、为父、为玉、为金、为寒、为冰、为大赤、为良马、为老马、为瘠马、为驳马、为木果。',
    '乾为首。',
    '乾为马。',
    '乾天也，故称乎父。',
  ],
  2: [
    '兑，说也。',
    '兑为泽、为少女、为巫、为口舌、为毁折、为附决。其于地也，为刚卤。为妾、为羊。',
    '兑为口。',
    '兑为羊。',
    '兑三索而得女，故谓之少女。',
  ],
  3: [
    '离，丽也。',
    '离为火、为日、为电、为中女、为甲胄、为戈兵。其于人也，为大腹，为乾卦。为鳖、为蟹、为蠃、为蚌、为龟。其于木也，为科上槁。',
    '离为目。',
    '离为雉。',
    '离再索而得女，故谓之中女。',
  ],
  4: [
    '震，动也。',
    '震为雷、为龙、为玄黄、为敷、为大涂、为长子、为决躁、为苍筤竹、为萑苇。',
    '震为足。',
    '震为龙。',
    '震一索而得男，故谓之长男。',
  ],
  5: [
    '巽，入也。',
    '巽为木、为风、为长女、为绳直、为工、为白、为长、为高、为进退、为不果、为臭。',
    '巽为股。',
    '巽为鸡。',
    '巽一索而得女，故谓之长女。',
  ],
  6: [
    '坎，陷也。',
    '坎为水、为沟渎、为隐伏、为矫輮、为弓轮。其于人也，为加忧、为心病、为耳痛、为血卦、为赤。',
    '坎为耳。',
    '坎为豕。',
    '坎再索而得男，故谓之中男。',
  ],
  7: [
    '艮，止也。',
    '艮为山、为径路、为小石、为门阙、为果蓏、为阍寺、为指、为狗、为鼠、为黔喙之属。其于木也，为坚多节。',
    '艮为手。',
    '艮为狗。',
    '艮三索而得男，故谓之少男。',
  ],
  8: [
    '坤，顺也。',
    '坤为地、为母、为布、为釜、为吝啬、为均、为子母牛、为大舆、为文、为众、为柄、其于地也为黑。',
    '坤为腹。',
    '坤为牛。',
    '坤地也，故称乎母。',
  ],
})
```

`src/core/xiang/index.ts`：

```ts
import { ANIMAL, ANIMAL_SOURCE } from './animal'
import { BODY, BODY_SOURCE } from './body'
import { COLOR, COLOR_SOURCE } from './color'
import { DIRECTION_EARLIER, DIRECTION_EARLIER_SOURCE, DIRECTION_LATER, DIRECTION_LATER_SOURCE } from './direction'
import { ELEMENT, ELEMENT_SOURCE } from './element'
import { FAMILY, FAMILY_SOURCE } from './family'
import { PLANT, PLANT_SOURCE } from './plant'
import { QUOTES } from './quotes'
import { SEASON, SEASON_SOURCE } from './season'
import { VIRTUE, VIRTUE_SOURCE } from './virtue'
import type { GuaXiang, Source, XiangField, WuxingField } from './types'

export type { GuaXiang, Source, XiangField, WuxingField } from './types'

function field(value: string, source: Source): XiangField {
  return { value, source }
}

function buildGuaXiang(n: number): GuaXiang {
  const colorValue = COLOR[n]
  return {
    virtue: field(VIRTUE[n], VIRTUE_SOURCE),
    element: { value: ELEMENT[n], source: ELEMENT_SOURCE } satisfies WuxingField,
    directionLater: field(DIRECTION_LATER[n], DIRECTION_LATER_SOURCE),
    directionEarlier: field(DIRECTION_EARLIER[n], DIRECTION_EARLIER_SOURCE),
    family: field(FAMILY[n], FAMILY_SOURCE),
    body: field(BODY[n], BODY_SOURCE),
    animal: field(ANIMAL[n], ANIMAL_SOURCE),
    plant: field(PLANT[n], PLANT_SOURCE),
    season: field(SEASON[n], SEASON_SOURCE),
    color: colorValue === null ? null : field(colorValue, COLOR_SOURCE),
    quotes: [...QUOTES[n]],
  }
}

/**
 * 《说卦传》取象总表。内容分文件维护，这里只做组装：
 * 卦德在 virtue.ts、五行在 element.ts、方位在 direction.ts，以此类推。
 */
export const XIANG: Record<number, GuaXiang> = Object.freeze({
  1: buildGuaXiang(1),
  2: buildGuaXiang(2),
  3: buildGuaXiang(3),
  4: buildGuaXiang(4),
  5: buildGuaXiang(5),
  6: buildGuaXiang(6),
  7: buildGuaXiang(7),
  8: buildGuaXiang(8),
})

export function getXiang(n: number): GuaXiang {
  const x = XIANG[n]
  if (!x) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return x
}
```

然后删除 `src/core/xiang.ts`（`git rm src/core/xiang.ts`）。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/xiang-files.test.ts src/__tests__/xiang.test.ts src/__tests__/xiang-golden.test.ts src/__tests__/report-render.test.tsx`
Expected: PASS（既有取象测试全部仍通过，说明只改了结构没改内容）

- [ ] **Step 5: 写失败测试 `src/__tests__/profile-content.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { PROFILE_RULE_GROUPS } from '../llm/profile/rules'
import { PROFILE_SECTIONS, PROFILE_SECTION_TITLES } from '../llm/profile/sections'

describe('画像结构文件', () => {
  it('小节标题与顺序固定', () => {
    expect(PROFILE_SECTION_TITLES).toEqual([
      '一句话画像',
      '核心性格',
      '优势',
      '挑战',
      '事业',
      '感情与家庭',
      '身体',
      '方位与时令',
      '当下建议',
    ])
  })

  it('每个小节都有稳定标识与写作要求', () => {
    expect(PROFILE_SECTIONS.every((s) => s.key.length > 0)).toBe(true)
    expect(PROFILE_SECTIONS.every((s) => s.guide.length > 0)).toBe(true)
  })

  it('小节标识不重复', () => {
    const keys = PROFILE_SECTIONS.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('提示词规则文件', () => {
  it('按依据边界、语气、禁区分组', () => {
    expect(PROFILE_RULE_GROUPS.map((g) => g.title)).toEqual(['依据边界', '语气', '禁区'])
  })

  it('每组都有条目', () => {
    expect(PROFILE_RULE_GROUPS.every((g) => g.items.length > 0)).toBe(true)
  })
})
```

- [ ] **Step 6: 写失败测试 `src/__tests__/prompts.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { PROFILE_RULE_GROUPS } from '../llm/profile/rules'
import { PROFILE_SECTIONS } from '../llm/profile/sections'
import {
  SYSTEM_PROMPT,
  buildFollowUpMessages,
  buildProfileMessages,
  buildSystemPrompt,
  trimHistory,
} from '../llm/prompts'

describe('SYSTEM_PROMPT', () => {
  it('包含角色与输出结构要求', () => {
    expect(SYSTEM_PROMPT).toContain('生命数字解读顾问')
    expect(SYSTEM_PROMPT).toContain('二级标题')
  })

  it('包含全部小节标题', () => {
    for (const section of PROFILE_SECTIONS) {
      expect(SYSTEM_PROMPT).toContain(section.title)
    }
  })

  it('包含全部规则条目', () => {
    for (const group of PROFILE_RULE_GROUPS) {
      for (const item of group.items) {
        expect(SYSTEM_PROMPT).toContain(item)
      }
    }
  })

  it('由数据文件拼装：角色句 + 每个规则分组 + 输出结构块', () => {
    const blocks = SYSTEM_PROMPT.split('\n\n')
    // 角色句 1 块 + 规则分组若干块 + 输出结构 1 块
    expect(blocks).toHaveLength(PROFILE_RULE_GROUPS.length + 2)
    expect(blocks[0]).toBe(PROMPT_ROLE)
    for (const group of PROFILE_RULE_GROUPS) {
      expect(blocks).toContain(`【${group.title}】\n${group.items.map((item) => `- ${item}`).join('\n')}`)
    }
    const sectionLines = PROFILE_SECTIONS.map((section, i) => `${i + 1}. ${section.title}：${section.guide}`)
    expect(blocks[blocks.length - 1]).toContain(sectionLines.join('\n'))
  })
})

describe('prompts.ts 只做拼接', () => {
  it('源码里不出现数据文件里的任何内容字面量', () => {
    // 用 Vite 的 ?raw 导入拿到源码原文
    const literals = [
      PROMPT_ROLE,
      PROMPT_OUTPUT_FORMAT,
      ...PROFILE_RULE_GROUPS.flatMap((group) => group.items),
      ...PROFILE_SECTIONS.map((section) => section.title),
      ...PROFILE_SECTIONS.map((section) => section.guide),
    ]
    for (const literal of literals) {
      expect(source.includes(literal), `prompts.ts 不应出现内容字面量「${literal}」`).toBe(false)
    }
  })
})

describe('buildProfileMessages', () => {
  it('系统提示词在前，上下文作为 user 消息在后', () => {
    const msgs = buildProfileMessages('【基本事实】……')
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('system')
    expect(msgs[1].role).toBe('user')
    expect(msgs[1].content).toContain('【基本事实】')
  })
})

describe('trimHistory', () => {
  it('默认只保留最近 8 轮', () => {
    // 24 条 = 12 轮，超过默认上限 8 轮，裁剪后剩 16 条（8 轮）
    const history = Array.from({ length: 24 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `第${i}条`,
    }))
    const trimmed = trimHistory(history)
    expect(trimmed).toHaveLength(16)
    expect(trimmed[0].content).toBe('第8条')
  })

  it('历史为空时返回空数组', () => {
    expect(trimHistory([])).toEqual([])
  })

  it('不足上限时原样返回', () => {
    const history = [{ role: 'user' as const, content: '你好' }]
    expect(trimHistory(history)).toEqual(history)
  })

  it('长度恰好等于上限时原样返回', () => {
    const history = Array.from({ length: 16 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `第${i}条`,
    }))
    expect(trimHistory(history)).toEqual(history)
  })

  it('奇数长度裁剪后首条不是 assistant，不留无头回答', () => {
    const history = Array.from({ length: 25 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `第${i}条`,
    }))
    const trimmed = trimHistory(history)
    expect(trimmed[0].role).toBe('user')
    expect(trimmed.length).toBe(15)
  })
})

describe('buildFollowUpMessages', () => {
  it('依次为系统、画像上下文、历史、问题', () => {
    const msgs = buildFollowUpMessages({
      contextText: '【基本事实】……',
      profileText: '## 核心性格\n……',
      history: [{ role: 'user', content: '上一问' }],
      question: '下一问',
    })
    expect(msgs[0].role).toBe('system')
    expect(msgs[1].content).toContain('【基本事实】')
    expect(msgs[2].content).toContain('## 核心性格')
    expect(msgs[3].role).toBe('user')
    expect(msgs[3].content).toBe('上一问')
    expect(msgs[4].role).toBe('user')
    expect(msgs[4].content).toBe('下一问')
  })
})
```

**额外要求（源码级守卫）**：`src/__tests__/prompts.test.ts` 里用 Vite 的 `?raw` 导入拿到 `src/llm/prompts.ts` 源码原文，断言其中不出现 `profile/` 数据文件里的任何规则条目、小节标题、角色句、格式句字面量——这是「内容文件化」这条约束的自动化守卫，必须非空洞（自己验证过它会失败）。为此在 `tsconfig.json` 增加 `"types": ["vite/client"]`（仓库无 `@types/node`，不新增依赖）。

- [ ] **Step 7: 跑测试确认失败**

Run: `npx vitest run src/__tests__/profile-content.test.ts src/__tests__/prompts.test.ts`
Expected: FAIL，报 `Failed to resolve import "../llm/profile/sections"`

- [ ] **Step 8: 实现画像内容文件与提示词组装**

`src/llm/profile/sections.ts`：

```ts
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
  { key: 'advice', title: '当下建议', guide: '写两到三条现在就能做的具体建议。' },
]

/** 小节标题顺序，模型输出必须按这个顺序 */
export const PROFILE_SECTION_TITLES: string[] = PROFILE_SECTIONS.map((s) => s.title)
```

`src/llm/profile/rules.ts`：

```ts
/**
 * 提示词里的规则条目。角色之外的一切约束都写在这里，
 * prompts.ts 只负责把它们拼成提示词，不在这里另写内容。
 */
export interface ProfileRuleGroup {
  /** 分组标题，提示词里显示为【分组标题】 */
  title: string
  /** 该组下的规则条目 */
  items: string[]
}

export const PROFILE_RULE_GROUPS: ProfileRuleGroup[] = [
  {
    title: '依据边界',
    items: [
      '只依据用户给出的事实、取象与卦辞大象传解读，不引入体系外的概念。',
      '不做年龄阶段划分，不做命理大运推断。',
      '不编造用户资料里没有的信息。',
    ],
  },
  {
    title: '语气',
    items: [
      '温和、具体、可执行。',
      '结合年龄与性别的生活语境，但不做性别刻板推断。',
      '提到卦象时用一句话说明它意味着什么。',
    ],
  },
  {
    title: '禁区',
    items: [
      '不做医疗、法律、投资建议。',
      '不做绝对断言，不使用「一定」「必然」这类词。',
    ],
  },
]
```

`src/llm/profile/templates.ts`：

```ts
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

/** 输出结构块里的顺序提示语 */
export const PROMPT_SECTION_ORDER_HINT = '依次写出下列小节，标题一字不改：'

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
```

`src/llm/profile/index.ts`：

```ts
export * from './format'
export * from './rules'
export * from './sections'
export * from './templates'
```

`src/llm/types.ts`：

```ts
export type ChatRole = 'system' | 'user' | 'assistant'

export interface ChatMessage {
  role: ChatRole
  content: string
}

/** 非敏感配置：接口地址、模型名、主题，持久化在应用配置存储里 */
export interface AppSettings {
  baseUrl: string
  model: string
  theme: string
}

/** 一次流式请求的载荷；requestId 由前端生成 */
export interface ChatRequestPayload {
  requestId: string
  messages: ChatMessage[]
  model: string
}
```

`src/llm/prompts.ts`：

```ts
import {
  FOLLOWUP_CONTEXT_INSTRUCTION,
  PROFILE_DRAFT_LABEL,
  PROFILE_REQUEST_INSTRUCTION,
  PROFILE_RULE_GROUPS,
  PROFILE_SECTIONS,
  PROMPT_GROUP_HEADING_TEMPLATE,
  PROMPT_OUTPUT_BLOCK_TEMPLATE,
  PROMPT_OUTPUT_FORMAT,
  PROMPT_OUTPUT_HEADING,
  PROMPT_ROLE,
  PROMPT_SECTION_LINE_TEMPLATE,
  PROMPT_SECTION_ORDER_HINT,
} from './profile'
import type { ChatMessage } from './types'

// 角色句与格式句的内容在 profile/format.ts，这里只引用，不复制
export { PROMPT_OUTPUT_FORMAT, PROMPT_ROLE } from './profile'

/**
 * 模板占位符替换：把模板里的 {name} 换成给定内容。
 * 模板本身在 profile/templates.ts，这里只做替换，不写任何内容文案。
 */
function fill(template: string, values: Record<string, string>): string {
  let out = template
  for (const [key, value] of Object.entries(values)) {
    out = out.split(`{${key}}`).join(value)
  }
  return out
}

/**
 * 组装系统提示词。
 * 内容全部来自 profile/ 下的数据文件，这里只做拼接，
 * 想改结构或改写法，改数据文件，不要改这里。
 */
export function buildSystemPrompt(): string {
  const rules = PROFILE_RULE_GROUPS.map(
    (group) =>
      `${fill(PROMPT_GROUP_HEADING_TEMPLATE, { title: group.title })}\n${group.items
        .map((item) => `- ${item}`)
        .join('\n')}`,
  ).join('\n\n')
  const sections = PROFILE_SECTIONS.map((section, i) =>
    fill(PROMPT_SECTION_LINE_TEMPLATE, {
      index: String(i + 1),
      title: section.title,
      guide: section.guide,
    }),
  ).join('\n')
  const outputBlock = fill(PROMPT_OUTPUT_BLOCK_TEMPLATE, {
    heading: PROMPT_OUTPUT_HEADING,
    format: PROMPT_OUTPUT_FORMAT,
    hint: PROMPT_SECTION_ORDER_HINT,
    sections,
  })
  return [PROMPT_ROLE, rules, outputBlock].join('\n\n')
}

export const SYSTEM_PROMPT = buildSystemPrompt()

/** 画像请求：系统提示词 + 上下文 */
export function buildProfileMessages(contextText: string): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `${PROFILE_REQUEST_INSTRUCTION}\n\n${contextText}` },
  ]
}

/**
 * 追问请求：系统提示词 + 画像上下文 + 已生成画像 + 历史对话 + 本次问题。
 * 画像正文只作为背景，不要求模型复述。
 */
export function buildFollowUpMessages(opts: {
  contextText: string
  profileText: string
  history: ChatMessage[]
  question: string
}): ChatMessage[] {
  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `${FOLLOWUP_CONTEXT_INSTRUCTION}\n\n${opts.contextText}`,
    },
    { role: 'user', content: `${PROFILE_DRAFT_LABEL}\n${opts.profileText}` },
  ]
  messages.push(...opts.history)
  messages.push({ role: 'user', content: opts.question })
  return messages
}

/**
 * 对话历史裁剪：一轮 = 一条 user + 一条 assistant。默认上限 8 轮（16 条）。
 *
 * 先按条数从最旧处截断，再对齐段首：若保留段的首条是 assistant，
 * 说明它对应的 user 问题已经被裁掉，丢弃这条，避免把无头的模型回答送进追问请求。
 * 因此历史长度为奇数时，实际保留的是 7 个完整轮加 1 条未应答的 user 提问。
 */
export function trimHistory(history: ChatMessage[], maxRounds = 8): ChatMessage[] {
  const maxMessages = maxRounds * 2
  if (history.length <= maxMessages) return history
  const kept = history.slice(history.length - maxMessages)
  if (kept[0]?.role === 'assistant') return kept.slice(1)
  return kept
}
```

`src/core/context-structure.ts`：

```ts
/**
 * 送给模型的上下文小节标题。七个小节按此顺序拼成一段文本，
 * 改标题或加小节只改这里。
 */
export const CONTEXT_SECTION = {
  basic: '基本事实',
  derivation: '推演',
  innate: '先天卦',
  acquired: '后天卦',
  relation: '体用关系',
  combined: '组合卦',
  quotes: '取象原文',
} as const
```

`src/core/context.ts`：

```ts
import { CONTEXT_SECTION } from './context-structure'
import type { LifeNumberResult } from './life-number'
import type { GuaXiang } from './xiang'
import { XIANG_FIELD_LABELS } from './xiang/labels'
import type { WuxingRelation } from './wuxing'
import type { Hexagram } from './hexagrams'

export interface ContextInput {
  result: LifeNumberResult
  age: number
  gender: '男' | '女'
  innateXiang: GuaXiang
  acquiredXiang: GuaXiang
  relation: WuxingRelation
  hexagram: Hexagram
}

export interface ContextSection {
  title: string
  body: string
}

/** 各位数字相加的展示链：30 → 3 */
function rootChain(n: number): number[] {
  const chain = [n]
  let v = n
  while (v >= 10) {
    v = String(v)
      .split('')
      .reduce((acc, d) => acc + Number(d), 0)
    chain.push(v)
  }
  return chain
}

/** 除 8 的余数文案：余 0 时说明「余 0 作 8」 */
function remainderText(n: number): string {
  const r = n % 8
  return r === 0 ? '余 0 作 8' : `余 ${r}`
}

/**
 * 取象逐项文本。字段名与顺序取自取象标签表，每项带出处标注；
 * 说卦传未给色的卦不出现色行。
 */
function xiangBody(x: GuaXiang): string {
  const lines: string[] = []
  for (const { key, label } of XIANG_FIELD_LABELS) {
    const value = x[key]
    if (value === null) continue
    lines.push(`${label}：${value.value}（${value.source}）`)
  }
  return lines.join('\n')
}

export function buildContextSections(input: ContextInput): ContextSection[] {
  const { result, age, gender, innateXiang, acquiredXiang, relation, hexagram } = input
  const year = Number(result.dateString.slice(0, 4))
  const month = Number(result.dateString.slice(4, 6))
  const day = Number(result.dateString.slice(6, 8))

  const basic = [
    `出生日期：${year}年${month}月${day}日`,
    `性别：${gender}`,
    `周岁年龄：${age}`,
  ]

  const derivation = [
    `出生日期数字和：${result.digits.join('+')}=${result.sum}`,
    `先天数：${result.sum} ÷ 8 ${remainderText(result.sum)} → ${result.innate}`,
    `归元：${rootChain(result.sum).join(' → ')}`,
    `后天数：${result.root} ÷ 8 ${remainderText(result.root)} → ${result.acquired}`,
    `组合数：${result.combined}`,
  ]

  const combined = [
    `卦名：${hexagram.name}`,
    `卦辞：${hexagram.judgment}`,
    `大象传：${hexagram.image}`,
    `现代意象：${hexagram.modern}`,
  ]

  const quotes = [
    `先天卦（说卦传）\n${innateXiang.quotes.join('\n')}`,
    `后天卦（说卦传）\n${acquiredXiang.quotes.join('\n')}`,
  ]

  return [
    { title: CONTEXT_SECTION.basic, body: basic.join('\n') },
    { title: CONTEXT_SECTION.derivation, body: derivation.join('\n') },
    { title: CONTEXT_SECTION.innate, body: xiangBody(innateXiang) },
    { title: CONTEXT_SECTION.acquired, body: xiangBody(acquiredXiang) },
    { title: CONTEXT_SECTION.relation, body: `${relation.wuxingText}（${relation.relation}）：${relation.meaning}` },
    { title: CONTEXT_SECTION.combined, body: combined.join('\n') },
    { title: CONTEXT_SECTION.quotes, body: quotes.join('\n') },
  ]
}

/** 拼成送给模型的完整上下文文本 */
export function buildProfileContext(input: ContextInput): string {
  return buildContextSections(input)
    .map((s) => `【${s.title}】\n${s.body}`)
    .join('\n\n')
}
```

- [ ] **Step 9: 跑全量测试与类型检查**

Run: `npm test && npm run build`
Expected: PASS（全部用例通过，含阶段一 113 个用例），`tsc --noEmit` 与 `vite build` 均无错误

- [ ] **Step 10: 提交**

```bash
git add -A src/core src/llm src/__tests__
git commit -m "refactor(core): 取象分类文件化，画像结构与提示词拆成数据文件"
```

**自检**：`src/core/xiang/` 每个维度一个文件、`src/llm/profile/` 存画像结构与规则；`prompts.ts` 里没有任何具体规则文案，只有拼接逻辑；取象内容与拆分前逐字一致（Step 1 的真值表守住）；既有取象守卫测试全部通过；`src/ui/` 未被本任务触碰，界面仍只出现卦名、卦象、五行。

---

### Task 2: 画像分节解析

**Files:**
- Create: `src/llm/sections.ts`
- Create: `src/__tests__/sections.test.ts`

**Interfaces:**
- Consumes: 无（解析器只认 Markdown 的 `## ` 标题，不硬编码画像小节标题；标题定义在 Task 1 的 `src/llm/profile/sections.ts`，模型输出什么就渲染什么）
- Produces:
  - `src/llm/sections.ts`：`ProfileSection { heading: string | null; paragraphs: string[] }`、`splitSections(markdown: string): ProfileSection[]`、`InlineToken { type: 'text' | 'bold'; text: string }`、`parseInline(text: string): InlineToken[]`

- [ ] **Step 1: 写失败测试 `src/__tests__/sections.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { parseInline, splitSections } from '../llm/sections'

describe('splitSections', () => {
  it('按二级标题切分成多节', () => {
    const md = '## 核心性格\n\n外柔内刚。\n\n## 优势\n\n学习力强。'
    const sections = splitSections(md)
    expect(sections).toHaveLength(2)
    expect(sections[0].heading).toBe('核心性格')
    expect(sections[0].paragraphs).toEqual(['外柔内刚。'])
    expect(sections[1].heading).toBe('优势')
  })

  it('没有标题时整段作为一节兜底', () => {
    const sections = splitSections('就是一段话。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['就是一段话。'])
  })

  it('流式过程中的半截标题不产生空节', () => {
    const sections = splitSections('## 核心')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
    expect(sections[0].paragraphs).toEqual(['## 核心'])
  })

  it('同一节里的多个段落分开成数组元素', () => {
    const sections = splitSections('## 优势\n\n第一段。\n\n第二段。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBe('优势')
    expect(sections[0].paragraphs).toEqual(['第一段。', '第二段。'])
  })

  it('空文本返回空数组', () => {
    expect(splitSections('')).toEqual([])
  })

  it('一级标题按普通文本处理，不当作分节', () => {
    const sections = splitSections('# 标题\n\n正文。')
    expect(sections).toHaveLength(1)
    expect(sections[0].heading).toBeNull()
  })
})

describe('parseInline', () => {
  it('识别 **加粗** 片段', () => {
    expect(parseInline('这是**重点**内容')).toEqual([
      { type: 'text', text: '这是' },
      { type: 'bold', text: '重点' },
      { type: 'text', text: '内容' },
    ])
  })

  it('没有加粗时返回单个文本片段', () => {
    expect(parseInline('普通文字')).toEqual([{ type: 'text', text: '普通文字' }])
  })

  it('未闭合的 ** 不当作加粗', () => {
    expect(parseInline('这是**未闭合')).toEqual([{ type: 'text', text: '这是**未闭合' }])
  })

  it('空串返回空数组', () => {
    expect(parseInline('')).toEqual([])
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/sections.test.ts`
Expected: FAIL，报 `Failed to resolve import "../llm/sections"`

- [ ] **Step 3: 实现 `src/llm/sections.ts`**

```ts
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/sections.test.ts`
Expected: PASS（10 个用例：splitSections 6 个 + parseInline 4 个）

- [ ] **Step 5: 提交**

```bash
git add src/llm/sections.ts src/__tests__/sections.test.ts
git commit -m "feat(llm): 画像分节与行内标记解析"
```

**自检**：分节函数对流式半截文本不产生空节；没有引入任何 Markdown 依赖。

---

### Task 3: Rust 侧钥匙串与设置存储

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Create: `src-tauri/src/keys.rs`
- Create: `src-tauri/src/commands/mod.rs`
- Create: `src-tauri/src/commands/settings.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**
- Consumes: 阶段一已有的 `src-tauri/src/lib.rs`（只注册了 `tauri::Builder::default().run(...)`）
- Produces:
  - `src-tauri/src/keys.rs`：`set_secret(secret: &str) -> Result<(), String>`、`get_secret() -> Result<Option<String>, String>`、`delete_secret() -> Result<(), String>`
  - `src-tauri/src/commands/settings.rs`：`Settings { base_url, model, theme }`（serde camelCase）、命令 `get_settings` / `save_settings` / `set_api_key` / `clear_api_key` / `has_api_key`

- [ ] **Step 1: 改 `src-tauri/Cargo.toml`**

把 `[dependencies]` 段改成：

```toml
[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tauri-plugin-store = "2.5"
keyring-core = "1.1"

[target.'cfg(not(target_os = "android"))'.dependencies]
keyring = { version = "4.2", features = ["v1"] }

[target.'cfg(target_os = "android")'.dependencies]
android-native-keyring-store = "2.0"
```

- [ ] **Step 2: 写 `src-tauri/src/keys.rs`**

```rust
//! 系统钥匙串封装。
//!
//! 桌面（macOS / Windows / Linux）走 `keyring` 4.2 的 v1 门面；
//! Android 的 v1 明确不支持，改用 `keyring-core` + `android-native-keyring-store`
//! （Android Keystore）。两条路径对外暴露同样的三个函数。

const SERVICE: &str = "com.lifenumber.app";
const USERNAME: &str = "api-key";

#[cfg(not(target_os = "android"))]
mod backend {
    use keyring::v1::{Entry, Error};
    use super::{SERVICE, USERNAME};

    fn entry() -> Result<Entry, String> {
        Entry::new(SERVICE, USERNAME).map_err(|e| format!("系统钥匙串不可用：{e}"))
    }

    pub fn set(secret: &str) -> Result<(), String> {
        entry()?
            .set_password(secret)
            .map_err(|e| format!("写入系统钥匙串失败：{e}"))
    }

    pub fn get() -> Result<Option<String>, String> {
        match entry()?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("读取系统钥匙串失败：{e}")),
        }
    }

    pub fn delete() -> Result<(), String> {
        match entry()?.delete_credential() {
            Ok(()) => Ok(()),
            Err(Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("清除系统钥匙串失败：{e}")),
        }
    }
}

#[cfg(target_os = "android")]
mod backend {
    use std::sync::OnceLock;

    use keyring_core::Entry;
    use super::{SERVICE, USERNAME};

    /// Android Keystore 后端只能初始化一次，失败原因也要记住
    static STORE_INIT: OnceLock<Result<(), String>> = OnceLock::new();

    fn ensure_store() -> Result<(), String> {
        STORE_INIT
            .get_or_init(|| {
                let store = android_native_keyring_store::Store::new()
                    .map_err(|e| format!("Android 钥匙串不可用：{e}"))?;
                keyring_core::set_default_store(store);
                Ok(())
            })
            .clone()
    }

    fn entry() -> Result<Entry, String> {
        ensure_store()?;
        Entry::new(SERVICE, USERNAME).map_err(|e| format!("系统钥匙串不可用：{e}"))
    }

    pub fn set(secret: &str) -> Result<(), String> {
        entry()?
            .set_password(secret)
            .map_err(|e| format!("写入系统钥匙串失败：{e}"))
    }

    pub fn get() -> Result<Option<String>, String> {
        match entry()?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring_core::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("读取系统钥匙串失败：{e}")),
        }
    }

    pub fn delete() -> Result<(), String> {
        match entry()?.delete_credential() {
            Ok(()) => Ok(()),
            Err(keyring_core::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("清除系统钥匙串失败：{e}")),
        }
    }
}

pub fn set_secret(secret: &str) -> Result<(), String> {
    backend::set(secret)
}

pub fn get_secret() -> Result<Option<String>, String> {
    backend::get()
}

pub fn delete_secret() -> Result<(), String> {
    backend::delete()
}
```

- [ ] **Step 3: 写 `src-tauri/src/commands/mod.rs`**

```rust
pub mod settings;
```

（Task 5 才创建 `llm` 模块，那时再补一行 `pub mod llm;`。本任务先不加，否则编译不过。）

- [ ] **Step 4: 写 `src-tauri/src/commands/settings.rs`**

```rust
use serde::{Deserialize, Serialize};
use tauri_plugin_store::StoreExt;

use crate::keys;

const STORE_FILE: &str = "settings.json";
const DEFAULT_THEME: &str = "xuanzhi";

/// 非敏感配置。接口地址、模型名、主题都存应用配置存储，API key 不在这里。
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub base_url: String,
    pub model: String,
    pub theme: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            base_url: String::new(),
            model: String::new(),
            theme: DEFAULT_THEME.to_string(),
        }
    }
}

/// 读配置存储；文件不存在时返回默认值
#[tauri::command]
pub fn get_settings(app: tauri::AppHandle) -> Result<Settings, String> {
    let store = app.store(STORE_FILE).map_err(|e| format!("读取配置失败：{e}"))?;
    let mut settings = Settings::default();
    if let Some(serde_json::Value::String(value)) = store.get("baseUrl") {
        settings.base_url = value;
    }
    if let Some(serde_json::Value::String(value)) = store.get("model") {
        settings.model = value;
    }
    if let Some(serde_json::Value::String(value)) = store.get("theme") {
        if !value.is_empty() {
            settings.theme = value;
        }
    }
    Ok(settings)
}

/// 写配置存储。校验：接口地址非空时必须以 https:// 开头，且模型名非空。
#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: Settings) -> Result<(), String> {
    let base_url = settings.base_url.trim().to_string();
    let model = settings.model.trim().to_string();
    if !base_url.is_empty() {
        if !base_url.starts_with("https://") {
            return Err("接口地址必须以 https:// 开头".to_string());
        }
        if model.is_empty() {
            return Err("模型名不能为空".to_string());
        }
    }
    let theme = if settings.theme.is_empty() {
        DEFAULT_THEME.to_string()
    } else {
        settings.theme.clone()
    };
    let store = app.store(STORE_FILE).map_err(|e| format!("保存配置失败：{e}"))?;
    store.set("baseUrl", serde_json::Value::String(base_url));
    store.set("model", serde_json::Value::String(model));
    store.set("theme", serde_json::Value::String(theme));
    store.save().map_err(|e| format!("保存配置失败：{e}"))
}

/// 写入 API key 到系统钥匙串
#[tauri::command]
pub fn set_api_key(key: String) -> Result<(), String> {
    let key = key.trim().to_string();
    if key.is_empty() {
        return Err("API key 不能为空".to_string());
    }
    keys::set_secret(&key)
}

/// 清除系统钥匙串里的 API key
#[tauri::command]
pub fn clear_api_key() -> Result<(), String> {
    keys::delete_secret()
}

/// 钥匙串里是否已有 API key
#[tauri::command]
pub fn has_api_key() -> Result<bool, String> {
    Ok(keys::get_secret()?.is_some())
}
```

- [ ] **Step 5: 改 `src-tauri/src/lib.rs`**

```rust
mod commands;
mod keys;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::set_api_key,
            commands::settings::clear_api_key,
            commands::settings::has_api_key,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 6: 编译并跑测试**

Run: `cd src-tauri && cargo test`
Expected: 编译通过，`cargo test` 报 `0 passed`（本任务没有 Rust 单测）

若 `cargo` 报 `keyring` 拉不到，先跑 `cargo fetch`（crates.io 走 rsproxy-sparse 镜像，可用）。

- [ ] **Step 7: 提交**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/lib.rs src-tauri/src/keys.rs src-tauri/src/commands/mod.rs src-tauri/src/commands/settings.rs
git commit -m "feat(tauri): 系统钥匙串存 API key 与应用配置存储"
```

**自检**：`Cargo.toml` 里 `keyring` 只挂在非 Android 平台；`commands/mod.rs` 此时只有 `settings`；`get_settings` 在无配置文件时返回 `theme: "xuanzhi"`。

---

### Task 4: Rust 请求构造与 SSE 解析

**Files:**
- Create: `src-tauri/src/llm/mod.rs`
- Create: `src-tauri/src/llm/request.rs`
- Create: `src-tauri/src/llm/sse.rs`
- Modify: `src-tauri/Cargo.toml`

**Interfaces:**
- Consumes: 无（纯逻辑模块，不依赖 Tauri）
- Produces:
  - `src-tauri/src/llm/request.rs`：`ChatMessage { role: String, content: String }`（serde camelCase）、`normalize_base_url(base: &str) -> Result<String, String>`、`build_chat_url(base: &str) -> Result<String, String>`、`build_body(model: &str, messages: &[ChatMessage], stream: bool) -> serde_json::Value`、`map_error_status(status: u16, body: &str) -> String`
  - `src-tauri/src/llm/sse.rs`：`enum SseEvent { Data(String), Done }`、`struct SseParser`、`SseParser::new()`、`SseParser::push(&mut self, chunk: &str) -> Vec<SseEvent>`、`SseParser::finish(&mut self) -> Option<SseEvent>`

- [ ] **Step 1: 改 `src-tauri/Cargo.toml`**

在 `[dependencies]` 追加：

```toml
reqwest = { version = "0.12", default-features = false, features = ["json", "stream", "rustls-tls", "http2", "charset"] }
futures-util = "0.3"
```

- [ ] **Step 2: 写 `src-tauri/src/llm/mod.rs`**

```rust
pub mod request;
pub mod sse;
```

- [ ] **Step 3: 写 `src-tauri/src/llm/request.rs`**

```rust
use serde::{Deserialize, Serialize};

/// 与 OpenAI 兼容接口的一条消息
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

/// 规范化接口地址：去空白、去尾部斜杠；非空时必须以 https:// 开头
pub fn normalize_base_url(base: &str) -> Result<String, String> {
    let trimmed = base.trim();
    if trimmed.is_empty() {
        return Err("尚未配置接口地址".to_string());
    }
    if !trimmed.starts_with("https://") {
        return Err("接口地址必须以 https:// 开头".to_string());
    }
    Ok(trimmed.trim_end_matches('/').to_string())
}

/// 拼接 chat/completions 完整地址
pub fn build_chat_url(base: &str) -> Result<String, String> {
    let normalized = normalize_base_url(base)?;
    Ok(format!("{normalized}/chat/completions"))
}

/// 构造请求体
pub fn build_body(model: &str, messages: &[ChatMessage], stream: bool) -> serde_json::Value {
    let items: Vec<serde_json::Value> = messages
        .iter()
        .map(|m| serde_json::json!({ "role": m.role, "content": m.content }))
        .collect();
    serde_json::json!({
        "model": model,
        "messages": items,
        "stream": stream,
    })
}

/// 把 HTTP 状态码映射成中文提示
pub fn map_error_status(status: u16, body: &str) -> String {
    match status {
        401 | 403 => "API key 无效或没有访问权限，请到设置里检查".to_string(),
        404 => "接口地址不存在，请到设置里检查接口地址".to_string(),
        429 => "请求过多，请稍后再试".to_string(),
        400 => format!("请求被服务商拒绝：{}", summarize(body)),
        s if s >= 500 => format!("服务异常（{s}），请稍后再试"),
        s => format!("请求失败（{s}）：{}", summarize(body)),
    }
}

/// 错误正文摘要，最多 120 字
fn summarize(body: &str) -> String {
    let trimmed = body.trim();
    if trimmed.is_empty() {
        return "无详情".to_string();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 120 {
        return trimmed.to_string();
    }
    chars[..120].iter().collect::<String>() + "…"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_strips_trailing_slash() {
        assert_eq!(
            normalize_base_url("  https://api.openai.com/v1/  ").unwrap(),
            "https://api.openai.com/v1"
        );
    }

    #[test]
    fn normalize_rejects_empty_and_http() {
        assert!(normalize_base_url("").is_err());
        assert!(normalize_base_url("http://api.openai.com/v1").is_err());
    }

    #[test]
    fn chat_url_appends_route() {
        assert_eq!(
            build_chat_url("https://api.deepseek.com/v1").unwrap(),
            "https://api.deepseek.com/v1/chat/completions"
        );
    }

    #[test]
    fn body_has_model_messages_and_stream_flag() {
        let messages = vec![ChatMessage {
            role: "user".to_string(),
            content: "你好".to_string(),
        }];
        let body = build_body("gpt-4o-mini", &messages, true);
        assert_eq!(body["model"], "gpt-4o-mini");
        assert_eq!(body["stream"], true);
        assert_eq!(body["messages"][0]["role"], "user");
        assert_eq!(body["messages"][0]["content"], "你好");
    }

    #[test]
    fn status_mapping_is_specific() {
        assert!(map_error_status(401, "").contains("API key"));
        assert!(map_error_status(429, "").contains("过多"));
        assert!(map_error_status(503, "").contains("服务异常"));
        assert!(map_error_status(400, "bad model").contains("bad model"));
    }

    #[test]
    fn body_summary_is_truncated() {
        let long = "x".repeat(500);
        assert!(summarize(&long).chars().count() <= 121);
    }
}
```

- [ ] **Step 4: 写 `src-tauri/src/llm/sse.rs`**

```rust
//! SSE 增量解析。
//!
//! 服务端按 `data: {...}` 一帧一帧推，帧之间用空行分隔；
//! 网络分片可能在任意位置切开，所以要自己维护缓冲区。

#[derive(Debug, PartialEq)]
pub enum SseEvent {
    /// 一帧的 data 内容
    Data(String),
    /// `[DONE]` 结束标记
    Done,
}

#[derive(Default)]
pub struct SseParser {
    buffer: String,
}

impl SseParser {
    pub fn new() -> Self {
        Self {
            buffer: String::new(),
        }
    }

    /// 喂入一段网络数据，返回本次能解析出的完整事件
    pub fn push(&mut self, chunk: &str) -> Vec<SseEvent> {
        self.buffer.push_str(chunk);
        let mut events = Vec::new();
        loop {
            let (frame, rest) = match split_frame(&self.buffer) {
                Some(parts) => parts,
                None => break,
            };
            self.buffer = rest;
            if let Some(event) = parse_frame(&frame) {
                events.push(event);
            }
        }
        events
    }

    /// 流结束时处理残留缓冲；没有残留返回 None
    pub fn finish(&mut self) -> Option<SseEvent> {
        let rest = std::mem::take(&mut self.buffer);
        if rest.trim().is_empty() {
            return None;
        }
        parse_frame(&rest)
    }
}

/// 按空行切一帧，返回 (帧内容, 剩余缓冲)
fn split_frame(buffer: &str) -> Option<(String, String)> {
    let normalized = buffer.replace("\r\n", "\n");
    let index = normalized.find("\n\n")?;
    let frame = normalized[..index].to_string();
    let rest = normalized[index + 2..].to_string();
    Some((frame, rest))
}

/// 解析一帧，返回事件；注释行与无 data 的帧返回 None
fn parse_frame(frame: &str) -> Option<SseEvent> {
    let mut data_lines: Vec<&str> = Vec::new();
    for line in frame.split('\n') {
        let line = line.trim_end_matches('\r');
        if line.is_empty() || line.starts_with(':') {
            continue;
        }
        if let Some(rest) = line.strip_prefix("data:") {
            data_lines.push(rest.trim_start());
        }
    }
    if data_lines.is_empty() {
        return None;
    }
    let data = data_lines.join("\n");
    if data == "[DONE]" {
        return Some(SseEvent::Done);
    }
    if data.is_empty() {
        return None;
    }
    Some(SseEvent::Data(data))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_one_frame() {
        let mut parser = SseParser::new();
        let events = parser.push("data: {\"a\":1}\n\n");
        assert_eq!(events, vec![SseEvent::Data("{\"a\":1}".to_string())]);
    }

    #[test]
    fn parses_multiple_frames_in_one_chunk() {
        let mut parser = SseParser::new();
        let events = parser.push("data: one\n\ndata: two\n\n");
        assert_eq!(
            events,
            vec![
                SseEvent::Data("one".to_string()),
                SseEvent::Data("two".to_string())
            ]
        );
    }

    #[test]
    fn keeps_partial_frame_until_more_data_arrives() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: par").is_empty());
        assert!(parser.push("tial").is_empty());
        let events = parser.push("\n\n");
        assert_eq!(events, vec![SseEvent::Data("partial".to_string())]);
    }

    #[test]
    fn recognizes_done_marker() {
        let mut parser = SseParser::new();
        let events = parser.push("data: [DONE]\n\n");
        assert_eq!(events, vec![SseEvent::Done]);
    }

    #[test]
    fn ignores_comment_lines() {
        let mut parser = SseParser::new();
        let events = parser.push(": keep-alive\n\ndata: real\n\n");
        assert_eq!(events, vec![SseEvent::Data("real".to_string())]);
    }

    #[test]
    fn handles_crlf_line_endings() {
        let mut parser = SseParser::new();
        let events = parser.push("data: crlf\r\n\r\n");
        assert_eq!(events, vec![SseEvent::Data("crlf".to_string())]);
    }

    #[test]
    fn finish_handles_truncated_tail() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: tail").is_empty());
        assert_eq!(parser.finish(), Some(SseEvent::Data("tail".to_string())));
    }

    #[test]
    fn finish_on_empty_buffer_returns_none() {
        let mut parser = SseParser::new();
        assert_eq!(parser.finish(), None);
    }
}
```

- [ ] **Step 5: 跑 Rust 测试**

Run: `cd src-tauri && cargo test`
Expected: 编译通过，`request::tests` 6 个用例、`sse::tests` 8 个用例全部 PASS

- [ ] **Step 6: 提交**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/llm
git commit -m "feat(tauri): 请求构造与 SSE 增量解析"
```

**自检**：SSE 解析覆盖正常帧、多帧、半帧、注释帧、`[DONE]`、CRLF、截断尾帧七种情形；错误提示是中文且区分 401/429/5xx。

---

### Task 5: Rust 流式代理命令

**Files:**
- Create: `src-tauri/src/llm/client.rs`
- Create: `src-tauri/src/commands/llm.rs`
- Modify: `src-tauri/src/commands/mod.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**
- Consumes: Task 4 的 `request.rs` / `sse.rs`，Task 3 的 `commands::settings::get_settings` 与 `keys::get_secret`
- Produces:
  - `src-tauri/src/llm/client.rs`：`EVENT_CHUNK` / `EVENT_DONE` / `EVENT_ERROR` 常量、`probe(base_url, model)`、`stream(app, request_id, base_url, model, messages)`
  - `src-tauri/src/commands/llm.rs`：`ChatRequest { request_id, messages, model }`（serde camelCase）、命令 `test_connection`、`chat_stream`

- [ ] **Step 1: 写 `src-tauri/src/llm/client.rs`**

```rust
use std::time::Duration;

use futures_util::StreamExt;
use serde_json::json;
use tauri::{AppHandle, Emitter};

use crate::keys;
use crate::llm::request::{build_body, build_chat_url, map_error_status, ChatMessage};
use crate::llm::sse::{SseEvent, SseParser};

pub const EVENT_CHUNK: &str = "llm://chunk";
pub const EVENT_DONE: &str = "llm://done";
pub const EVENT_ERROR: &str = "llm://error";

/// 建一个带超时的 HTTP 客户端
fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("创建网络客户端失败：{e}"))
}

/// 从 OpenAI 兼容的流式响应里取增量文本
fn delta_of(data: &str) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(data).ok()?;
    let content = value.get("choices")?.get(0)?.get("delta")?.get("content")?.as_str()?;
    Some(content.to_string())
}

/// 发一条最短的非流式请求，验证配置是否可用
pub async fn probe(base_url: &str, model: &str) -> Result<String, String> {
    let url = build_chat_url(base_url)?;
    let key = keys::get_secret()?.ok_or_else(|| "尚未配置 API key".to_string())?;
    if model.trim().is_empty() {
        return Err("模型名不能为空".to_string());
    }
    let body = build_body(
        model,
        &[ChatMessage {
            role: "user".to_string(),
            content: "你好".to_string(),
        }],
        false,
    );
    let http = client()?;
    let response = http
        .post(url)
        .bearer_auth(key)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("连接失败：{e}"))?;
    let status = response.status().as_u16();
    if !(200..300).contains(&status) {
        let text = response.text().await.unwrap_or_default();
        return Err(map_error_status(status, &text));
    }
    Ok("连接正常".to_string())
}

/// 后台跑一次流式请求，把增量文本用事件推回前端
pub async fn stream(
    app: AppHandle,
    request_id: String,
    base_url: String,
    model: String,
    messages: Vec<ChatMessage>,
) {
    let emit_error = |message: String| {
        let _ = app.emit(
            EVENT_ERROR,
            json!({ "requestId": request_id, "message": message }),
        );
    };

    let url = match build_chat_url(&base_url) {
        Ok(url) => url,
        Err(e) => return emit_error(e),
    };
    let key = match keys::get_secret() {
        Ok(Some(key)) => key,
        Ok(None) => return emit_error("尚未配置 API key".to_string()),
        Err(e) => return emit_error(e),
    };
    if model.trim().is_empty() {
        return emit_error("模型名不能为空".to_string());
    }
    let http = match client() {
        Ok(http) => http,
        Err(e) => return emit_error(e),
    };

    let body = build_body(&model, &messages, true);
    let response = match http.post(url).bearer_auth(key).json(&body).send().await {
        Ok(response) => response,
        Err(e) => return emit_error(format!("连接失败：{e}")),
    };

    let status = response.status().as_u16();
    if !(200..300).contains(&status) {
        let text = response.text().await.unwrap_or_default();
        return emit_error(map_error_status(status, &text));
    }

    let mut parser = SseParser::new();
    let mut stream = response.bytes_stream();
    while let Some(item) = stream.next().await {
        let bytes = match item {
            Ok(bytes) => bytes,
            Err(e) => return emit_error(format!("网络中断：{e}")),
        };
        let chunk = match String::from_utf8(bytes) {
            Ok(chunk) => chunk,
            Err(e) => return emit_error(format!("响应解码失败：{e}")),
        };
        for event in parser.push(&chunk) {
            match event {
                SseEvent::Data(data) => {
                    if let Some(text) = delta_of(&data) {
                        if !text.is_empty() {
                            let _ = app.emit(
                                EVENT_CHUNK,
                                json!({ "requestId": request_id, "text": text }),
                            );
                        }
                    }
                }
                SseEvent::Done => {
                    let _ = app.emit(EVENT_DONE, json!({ "requestId": request_id }));
                    return;
                }
            }
        }
    }
    // 流正常结束但没有 [DONE]：把残留帧取出来，再按完成处理
    if let Some(SseEvent::Data(data)) = parser.finish() {
        if let Some(text) = delta_of(&data) {
            let _ = app.emit(
                EVENT_CHUNK,
                json!({ "requestId": request_id, "text": text }),
            );
        }
    }
    let _ = app.emit(EVENT_DONE, json!({ "requestId": request_id }));
}
```

- [ ] **Step 2: 写 `src-tauri/src/commands/llm.rs`**

```rust
use serde::Deserialize;
use tauri::AppHandle;

use crate::commands::settings::get_settings;
use crate::llm::client;
use crate::llm::request::ChatMessage;

/// 一次流式请求。requestId 由前端生成，前端据此过滤事件。
#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ChatRequest {
    pub request_id: String,
    pub messages: Vec<ChatMessage>,
    /// 为空时用配置里的模型名
    pub model: String,
}

/// 验证配置：发一条最短请求
#[tauri::command]
pub async fn test_connection(app: AppHandle) -> Result<String, String> {
    let settings = get_settings(app.clone())?;
    client::probe(&settings.base_url, &settings.model).await
}

/// 发起流式请求，立即返回 requestId，结果通过事件推送
#[tauri::command]
pub fn chat_stream(app: AppHandle, request: ChatRequest) -> Result<String, String> {
    let settings = get_settings(app.clone())?;
    let model = if request.model.trim().is_empty() {
        settings.model.clone()
    } else {
        request.model.trim().to_string()
    };
    let request_id = request.request_id.clone();
    let base_url = settings.base_url.clone();
    let messages = request.messages.clone();
    let _ = tauri::async_runtime::spawn(async move {
        client::stream(app, request_id, base_url, model, messages).await;
    });
    Ok(request.request_id)
}
```

- [ ] **Step 3: 改 `src-tauri/src/commands/mod.rs`**

```rust
pub mod llm;
pub mod settings;
```

- [ ] **Step 4: 改 `src-tauri/src/lib.rs`**

```rust
mod commands;
mod keys;
mod llm;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::set_api_key,
            commands::settings::clear_api_key,
            commands::settings::has_api_key,
            commands::llm::test_connection,
            commands::llm::chat_stream,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 5: 删掉 `Cargo.toml` 里的临时 `[[test]]` 目标**

Task 4 因为 `lib.rs` 尚未注册 `mod llm;`，临时在 `Cargo.toml` 加了

```toml
[[test]]
name = "llm"
path = "src/llm/mod.rs"
```

让单测能被 `cargo test` 编译。现在 `lib.rs` 已经注册 `mod llm;`，这行必须删掉，否则同一模块会被编译两份（测试重复计数、构建时间翻倍）。

```bash
# 删除 src-tauri/Cargo.toml 里的 [[test]] 段落
```

- [ ] **Step 6: 编译并跑测试**

Run: `cd src-tauri && cargo test`
Expected: 编译通过，Task 4 的单测仍然全部 PASS

若报 `reqwest` 拉取失败，先跑 `cargo fetch`；若报 aws-lc-rs 相关错误，说明 feature 写错了，必须是 `rustls-tls`（0.12 的 `rustls-tls` 走 ring）。

- [ ] **Step 7: 提交**

```bash
git add src-tauri/src/lib.rs src-tauri/src/commands src-tauri/src/llm src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "feat(tauri): 模型流式代理命令与事件推送"
```

**自检**：`chat_stream` 立即返回、不阻塞；`requestId` 原样回显；错误全部通过 `llm://error` 事件带中文消息返回。

---

### Task 6: 前端模型客户端与流式 Hook

**Files:**
- Create: `src/llm/client.ts`
- Create: `src/llm/providers.ts`
- Create: `src/ui/hooks/useChatStream.ts`
- Create: `src/__tests__/llm-client.test.ts`
- Create: `src/__tests__/use-chat-stream.test.tsx`

**Interfaces:**
- Consumes: Task 1 的 `src/llm/types.ts`（`AppSettings`、`ChatMessage`、`ChatRequestPayload`）
- Produces:
  - `src/llm/client.ts`：`isTauri(): boolean`、`getSettings(): Promise<AppSettings>`、`saveSettings(settings: AppSettings): Promise<void>`、`setApiKey(key: string): Promise<void>`、`clearApiKey(): Promise<void>`、`hasApiKey(): Promise<boolean>`、`testConnection(): Promise<string>`、`streamChat(request: ChatRequestPayload, callbacks: StreamCallbacks): Promise<void>`、`newRequestId(): string`
  - `src/llm/providers.ts`：`ProviderPreset { id: string; name: string; baseUrl: string }`、`PROVIDERS: ProviderPreset[]`
  - `src/ui/hooks/useChatStream.ts`：`StreamStatus = 'idle' | 'streaming' | 'done' | 'error'`、`UseChatStream { text: string; status: StreamStatus; error: string | null; start(messages: ChatMessage[]): void; reset(): void }`、`useChatStream(): UseChatStream`

- [ ] **Step 1: 写 `src/llm/providers.ts`**

```ts
export interface ProviderPreset {
  id: string
  name: string
  baseUrl: string
}

/**
 * 常见服务商的 OpenAI 兼容接口地址。模型名由用户按服务商文档填写，
 * 这里不写死，避免模型改版后给出过时名字。
 */
export const PROVIDERS: ProviderPreset[] = [
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  {
    id: 'qwen',
    name: '通义千问（百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  },
  { id: 'minimaxi', name: 'MiniMax（中国大陆）', baseUrl: 'https://api.minimaxi.com/v1' },
  { id: 'minimaxio', name: 'MiniMax（国际）', baseUrl: 'https://api.minimax.io/v1' },
  { id: 'custom', name: '自定义', baseUrl: '' },
]
```

- [ ] **Step 2: 写失败测试 `src/__tests__/llm-client.test.ts`**

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSettings, hasApiKey, saveSettings, streamChat } from '../llm/client'

const invoke = vi.fn()
const listen = vi.fn()

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invoke(...args),
}))
vi.mock('@tauri-apps/api/event', () => ({
  listen: (...args: unknown[]) => listen(...args),
}))

describe('llm client', () => {
  beforeEach(() => {
    invoke.mockReset()
    listen.mockReset()
    listen.mockResolvedValue(() => {})
    // 让 isTauri() 判定为真
    ;(globalThis as { window?: unknown }).window = globalThis
    Object.defineProperty(globalThis, '__TAURI_INTERNALS__', {
      value: {},
      configurable: true,
    })
  })

  it('get_settings 走 invoke 并返回配置', async () => {
    invoke.mockResolvedValue({ baseUrl: 'https://a/v1', model: 'm', theme: 'xuanzhi' })
    await expect(getSettings()).resolves.toEqual({
      baseUrl: 'https://a/v1',
      model: 'm',
      theme: 'xuanzhi',
    })
    expect(invoke).toHaveBeenCalledWith('get_settings')
  })

  it('save_settings 传 settings 字段', async () => {
    invoke.mockResolvedValue(null)
    await saveSettings({ baseUrl: 'https://a/v1', model: 'm', theme: 'xuanjin' })
    expect(invoke).toHaveBeenCalledWith('save_settings', {
      settings: { baseUrl: 'https://a/v1', model: 'm', theme: 'xuanjin' },
    })
  })

  it('has_api_key 返回布尔', async () => {
    invoke.mockResolvedValue(true)
    await expect(hasApiKey()).resolves.toBe(true)
  })

  it('streamChat 先注册监听再调用命令，并按 requestId 过滤事件', async () => {
    const handlers: Record<string, (e: { payload: unknown }) => void> = {}
    listen.mockImplementation((event: string, handler: (e: { payload: unknown }) => void) => {
      handlers[event] = handler
      return Promise.resolve(() => {})
    })
    invoke.mockImplementation((cmd: string) => {
      if (cmd === 'chat_stream') {
        handlers['llm://chunk']({ payload: { requestId: 'r1', text: '甲' } })
        handlers['llm://chunk']({ payload: { requestId: 'other', text: '忽略' } })
        handlers['llm://done']({ payload: { requestId: 'r1' } })
        return Promise.resolve('r1')
      }
      return Promise.resolve(null)
    })

    const chunks: string[] = []
    let done = false
    await streamChat(
      { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
      {
        onChunk: (t) => chunks.push(t),
        onDone: () => {
          done = true
        },
        onError: () => {},
      },
    )
    expect(chunks).toEqual(['甲'])
    expect(done).toBe(true)
    expect(invoke).toHaveBeenCalledWith('chat_stream', {
      request: { requestId: 'r1', messages: [{ role: 'user', content: '你好' }], model: 'm' },
    })
  })

  it('命令失败时走 onError', async () => {
    invoke.mockRejectedValue('接口地址必须以 https:// 开头')
    const errors: string[] = []
    await streamChat(
      { requestId: 'r2', messages: [], model: 'm' },
      { onChunk: () => {}, onDone: () => {}, onError: (m) => errors.push(m) },
    )
    expect(errors[0]).toContain('https')
  })
})
```

- [ ] **Step 3: 跑测试确认失败**

Run: `npx vitest run src/__tests__/llm-client.test.ts`
Expected: FAIL，报 `Failed to resolve import "../llm/client"`

- [ ] **Step 4: 实现 `src/llm/client.ts`**

```ts
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type { AppSettings, ChatMessage, ChatRequestPayload } from './types'

/** 是否运行在 Tauri 容器里；浏览器里跑 Vite dev 时为 false */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

function needTauri(): void {
  if (!isTauri()) {
    throw new Error('当前环境无法调用本地服务，请用桌面应用运行')
  }
}

export async function getSettings(): Promise<AppSettings> {
  needTauri()
  const settings = await invoke<AppSettings>('get_settings')
  return {
    baseUrl: settings.baseUrl ?? '',
    model: settings.model ?? '',
    theme: settings.theme ?? 'xuanzhi',
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  needTauri()
  await invoke('save_settings', { settings })
}

export async function setApiKey(key: string): Promise<void> {
  needTauri()
  await invoke('set_api_key', { key })
}

export async function clearApiKey(): Promise<void> {
  needTauri()
  await invoke('clear_api_key')
}

export async function hasApiKey(): Promise<boolean> {
  needTauri()
  return invoke<boolean>('has_api_key')
}

export async function testConnection(): Promise<string> {
  needTauri()
  return invoke<string>('test_connection')
}

export interface StreamCallbacks {
  onChunk(text: string): void
  onDone(): void
  onError(message: string): void
}

/**
 * 发起一次流式请求。
 *
 * 事件监听必须先于命令注册：Rust 侧可能在命令返回后极快就推来第一个 chunk，
 * 而 requestId 由前端生成，所以先监听再 invoke 不会漏内容。
 *
 * 监听器不能在 finally 里解除：Rust 的 `chat_stream` 是 spawn 后台跑、立即返回，
 * finally 会在命令返回时立刻执行，把三个监听器全解除掉，之后推来的
 * chunk / done / error 全部丢失。所以改为在 done / error / invoke 失败时解除。
 */
export async function streamChat(
  request: ChatRequestPayload,
  callbacks: StreamCallbacks,
): Promise<void> {
  needTauri()
  const unlisteners: Array<() => void> = []
  let settled = false
  // 只解除一次；done / error / invoke 失败三条路径都会走到
  const cleanup = (): void => {
    if (settled) return
    settled = true
    unlisteners.forEach((unlisten) => unlisten())
  }
  try {
    unlisteners.push(
      await listen<{ requestId: string; text: string }>('llm://chunk', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onChunk(event.payload.text)
        }
      }),
    )
    unlisteners.push(
      await listen<{ requestId: string }>('llm://done', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onDone()
          cleanup()
        }
      }),
    )
    unlisteners.push(
      await listen<{ requestId: string; message: string }>('llm://error', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onError(event.payload.message)
          cleanup()
        }
      }),
    )
    await invoke('chat_stream', { request })
  } catch (error) {
    callbacks.onError(error instanceof Error ? error.message : String(error))
    cleanup()
  }
}

/** 生成一个本次会话内唯一的请求 ID */
let counter = 0
export function newRequestId(): string {
  counter += 1
  return `req-${Date.now()}-${counter}`
}
```

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run src/__tests__/llm-client.test.ts`
Expected: PASS（5 个用例）

- [ ] **Step 6: 写失败测试 `src/__tests__/use-chat-stream.test.tsx`**

```tsx
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatStream } from '../ui/hooks/useChatStream'
import { streamChat } from '../llm/client'

vi.mock('../llm/client', () => ({
  streamChat: vi.fn(),
  newRequestId: () => 'req-1',
}))

const mocked = vi.mocked(streamChat)

describe('useChatStream', () => {
  beforeEach(() => {
    mocked.mockReset()
  })

  it('初始为空闲', () => {
    const { result } = renderHook(() => useChatStream())
    expect(result.current.status).toBe('idle')
    expect(result.current.text).toBe('')
  })

  it('流式过程中累积文本，结束后标记 done', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onChunk('乙')
      callbacks.onDone()
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    expect(result.current.text).toBe('甲乙')
    expect(result.current.status).toBe('done')
  })

  it('出错时保留已出内容并记录错误', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onError('网络中断')
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    expect(result.current.text).toBe('甲')
    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('网络中断')
  })

  it('reset 清空文本与状态', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('甲')
      callbacks.onDone()
    })
    const { result } = renderHook(() => useChatStream())
    await act(async () => {
      result.current.start([{ role: 'user', content: '你好' }])
    })
    act(() => {
      result.current.reset()
    })
    expect(result.current.text).toBe('')
    expect(result.current.status).toBe('idle')
  })
})
```

- [ ] **Step 7: 跑测试确认失败**

Run: `npx vitest run src/__tests__/use-chat-stream.test.tsx`
Expected: FAIL，报 `Failed to resolve import "../ui/hooks/useChatStream"`

- [ ] **Step 8: 实现 `src/ui/hooks/useChatStream.ts`**

```ts
import { useCallback, useRef, useState } from 'react'
import { newRequestId, streamChat } from '../../llm/client'
import type { ChatMessage } from '../../llm/types'

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'error'

export interface UseChatStream {
  text: string
  status: StreamStatus
  error: string | null
  start(messages: ChatMessage[]): void
  reset(): void
}

/**
 * 一次流式请求的状态机。
 *
 * 用自增的序号屏蔽过期回调：重新生成时旧请求的迟到 chunk 不会污染新文本。
 */
export function useChatStream(): UseChatStream {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<StreamStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const generation = useRef(0)

  const start = useCallback((messages: ChatMessage[]) => {
    generation.current += 1
    const current = generation.current
    setText('')
    setError(null)
    setStatus('streaming')
    void streamChat(
      { requestId: newRequestId(), messages, model: '' },
      {
        onChunk: (chunk) => {
          if (generation.current !== current) return
          setText((prev) => prev + chunk)
        },
        onDone: () => {
          if (generation.current !== current) return
          setStatus('done')
        },
        onError: (message) => {
          if (generation.current !== current) return
          setError(message)
          setStatus('error')
        },
      },
    )
  }, [])

  const reset = useCallback(() => {
    generation.current += 1
    setText('')
    setError(null)
    setStatus('idle')
  }, [])

  return { text, status, error, start, reset }
}
```

- [ ] **Step 9: 跑测试确认通过**

Run: `npx vitest run src/__tests__/llm-client.test.ts src/__tests__/use-chat-stream.test.tsx`
Expected: PASS（全部通过）

- [ ] **Step 10: 提交**

```bash
git add src/llm/client.ts src/llm/providers.ts src/ui/hooks/useChatStream.ts src/__tests__/llm-client.test.ts src/__tests__/use-chat-stream.test.tsx
git commit -m "feat(llm): 前端模型客户端与流式 Hook"
```

**自检**：客户端不新增任何 npm 依赖；事件监听先于命令注册；过期回调被序号屏蔽。

---

### Task 7: 设置页模型配置与主题持久化

**Files:**
- Modify: `src/ui/pages/Settings.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles/global.css`
- Create: `src/__tests__/settings-api.test.tsx`

**Interfaces:**
- Consumes: Task 6 的 `src/llm/client.ts`（`getSettings` / `saveSettings` / `setApiKey` / `clearApiKey` / `hasApiKey` / `testConnection`）、Task 6 的 `src/llm/providers.ts`、Task 1 的 `AppSettings`
- Produces:
  - `src/ui/pages/Settings.tsx` 的 Props 保持 `{ theme: ThemeId; onThemeChange(t: ThemeId): void; onBack(): void }`，内部自管模型配置表单
  - `src/App.tsx` 启动时读配置恢复主题；切换主题时「读改写」回配置存储

- [ ] **Step 1: 写失败测试 `src/__tests__/settings-api.test.tsx`**

```tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Settings } from '../ui/pages/Settings'
import { getSettings, hasApiKey, saveSettings, setApiKey, testConnection } from '../llm/client'

vi.mock('../llm/client', () => ({
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  setApiKey: vi.fn(),
  clearApiKey: vi.fn(),
  hasApiKey: vi.fn(),
  testConnection: vi.fn(),
  isTauri: () => true,
}))

const mockedGet = vi.mocked(getSettings)
const mockedSave = vi.mocked(saveSettings)
const mockedSetKey = vi.mocked(setApiKey)
const mockedTest = vi.mocked(testConnection)

describe('设置页模型配置', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGet.mockResolvedValue({ baseUrl: '', model: '', theme: 'xuanzhi' })
    mockedSave.mockResolvedValue(undefined)
    mockedSetKey.mockResolvedValue(undefined)
    mockedTest.mockResolvedValue('连接正常')
    vi.mocked(hasApiKey).mockResolvedValue(false)
  })

  it('加载已有接口地址与模型名', async () => {
    mockedGet.mockResolvedValue({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      theme: 'xuanzhi',
    })
    render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
    await waitFor(() => {
      expect(screen.getByLabelText('接口地址')).toHaveValue('https://api.deepseek.com/v1')
    })
    expect(screen.getByLabelText('模型名')).toHaveValue('deepseek-chat')
  })

  it('保存时把接口地址与模型名写回配置', async () => {
    render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
    const baseUrlInput = screen.getByLabelText('接口地址')
    await waitFor(() => expect(baseUrlInput).toBeEnabled())
    fireEvent.change(baseUrlInput, { target: { value: 'https://a.example/v1' } })
    fireEvent.change(screen.getByLabelText('模型名'), { target: { value: 'm1' } })
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }))
    await waitFor(() => {
      expect(mockedSave).toHaveBeenCalledWith({
        baseUrl: 'https://a.example/v1',
        model: 'm1',
        theme: 'xuanzhi',
      })
    })
  })

  it('保存 API key 时调用 set_api_key 并给出提示', async () => {
    render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
    const keyInput = screen.getByLabelText('API key')
    await waitFor(() => expect(keyInput).toBeEnabled())
    fireEvent.change(keyInput, { target: { value: 'sk-test' } })
    fireEvent.click(screen.getByRole('button', { name: '保存密钥' }))
    await waitFor(() => expect(mockedSetKey).toHaveBeenCalledWith('sk-test'))
    expect(await screen.findByText('密钥已保存到系统钥匙串')).toBeInTheDocument()
  })

  it('测试连接成功时显示结果', async () => {
    render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText('连接正常')).toBeInTheDocument()
  })

  it('测试连接失败时显示中文错误', async () => {
    mockedTest.mockRejectedValue('API key 无效或没有访问权限，请到设置里检查')
    render(<Settings theme="xuanzhi" onThemeChange={() => {}} onBack={() => {}} />)
    await waitFor(() => expect(mockedGet).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    expect(await screen.findByText(/API key 无效/)).toBeInTheDocument()
  })
})
```

**注意**：`@testing-library/user-event` 不在依赖里，本任务一律用 `fireEvent`（`@testing-library/react` 已自带），不要新增 npm 依赖。

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/settings-api.test.tsx`
Expected: FAIL（找不到「接口地址」标签）

- [ ] **Step 3: 改 `src/ui/pages/Settings.tsx`**

```tsx
import { useEffect, useState } from 'react'
import {
  clearApiKey,
  getSettings,
  hasApiKey,
  saveSettings,
  setApiKey,
  testConnection,
} from '../../llm/client'
import { PROVIDERS } from '../../llm/providers'
import { THEMES, type ThemeId } from '../theme/themes'

interface Props {
  theme: ThemeId
  onThemeChange: (t: ThemeId) => void
  onBack: () => void
}

export function Settings({ theme, onThemeChange, onBack }: Props) {
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKeyValue] = useState('')
  const [keyStored, setKeyStored] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const [settings, stored] = await Promise.all([getSettings(), hasApiKey()])
        if (!alive) return
        setBaseUrl(settings.baseUrl)
        setModel(settings.model)
        setKeyStored(stored)
      } catch (e) {
        if (!alive) return
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (alive) setLoaded(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  function pickProvider(id: string) {
    const preset = PROVIDERS.find((p) => p.id === id)
    if (preset && preset.baseUrl) {
      setBaseUrl(preset.baseUrl)
    }
    setError(null)
  }

  async function handleSave() {
    setMessage(null)
    setError(null)
    try {
      await saveSettings({ baseUrl: baseUrl.trim(), model: model.trim(), theme })
      setMessage('配置已保存')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleSaveKey() {
    setMessage(null)
    setError(null)
    try {
      await setApiKey(apiKey.trim())
      setApiKeyValue('')
      setKeyStored(true)
      setMessage('密钥已保存到系统钥匙串')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleClearKey() {
    setMessage(null)
    setError(null)
    try {
      await clearApiKey()
      setKeyStored(false)
      setMessage('密钥已清除')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function handleTest() {
    setMessage(null)
    setError(null)
    setBusy(true)
    try {
      const result = await testConnection()
      setMessage(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <button className="topbar-link" onClick={onBack}>
          返回
        </button>
        <span className="topbar-title">设置</span>
        <span className="topbar-spacer" />
      </header>

      <main className="settings">
        <h2 className="section-title">主题</h2>
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={theme === t.id ? 'theme-item active' : 'theme-item'}
            onClick={() => onThemeChange(t.id)}
            aria-pressed={theme === t.id}
          >
            <span className="theme-name">{t.name}</span>
            <span className="theme-desc">{t.description}</span>
          </button>
        ))}

        <h2 className="section-title">模型服务</h2>
        <label className="field-label" htmlFor="provider">
          服务商预设
        </label>
        <select
          id="provider"
          className="field-input"
          value=""
          onChange={(e) => pickProvider(e.target.value)}
        >
          <option value="">选择预设（会覆盖接口地址）</option>
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <label className="field-label" htmlFor="baseurl">
          接口地址
        </label>
        <input
          id="baseurl"
          className="field-input"
          type="url"
          placeholder="https://api.deepseek.com/v1"
          value={baseUrl}
          disabled={!loaded}
          onChange={(e) => {
            setBaseUrl(e.target.value)
            setError(null)
          }}
        />

        <label className="field-label" htmlFor="model">
          模型名
        </label>
        <input
          id="model"
          className="field-input"
          type="text"
          placeholder="按服务商文档填写，例如 deepseek-chat"
          value={model}
          disabled={!loaded}
          onChange={(e) => {
            setModel(e.target.value)
            setError(null)
          }}
        />

        <label className="field-label" htmlFor="apikey">
          API key
        </label>
        <input
          id="apikey"
          className="field-input"
          type="password"
          placeholder={keyStored ? '已保存在系统钥匙串' : '粘贴服务商给的 key'}
          value={apiKey}
          disabled={!loaded}
          onChange={(e) => setApiKeyValue(e.target.value)}
        />
        <div className="settings-actions">
          <button className="secondary-button" onClick={handleSaveKey}>
            保存密钥
          </button>
          <button className="secondary-button" onClick={handleClearKey}>
            清除密钥
          </button>
          <button className="secondary-button" onClick={handleTest} disabled={busy}>
            测试连接
          </button>
        </div>

        <button className="primary-button" onClick={handleSave}>
          保存配置
        </button>

        {message && <p className="field-note">{message}</p>}
        {error && <p className="field-error">{error}</p>}
      </main>
    </div>
  )
}
```

**注意**：三个输入框在 `loaded` 之前是 `disabled`，避免「加载完成时把用户刚输入的内容覆盖掉」。

- [ ] **Step 4: 改 `src/App.tsx` 持久化主题**

把 `src/App.tsx` 整体替换为：

```tsx
import { useCallback, useEffect, useState } from 'react'
import { Home } from './ui/pages/Home'
import { Report } from './ui/pages/Report'
import { Settings } from './ui/pages/Settings'
import { DEFAULT_THEME, type ThemeId } from './ui/theme/themes'
import type { Birth } from './ui/types'
import { getSettings, saveSettings } from './llm/client'

type View = 'home' | 'report' | 'settings'
/** 设置页有两个入口（首页、报告页），返回时回到来源视图 */
type SettingsSource = 'home' | 'report'

export default function App() {
  const [view, setView] = useState<View>('home')
  const [settingsSource, setSettingsSource] = useState<SettingsSource>('home')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)

  // 启动时从应用配置存储恢复主题
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const settings = await getSettings()
        if (alive && settings.theme) {
          setTheme(settings.theme as ThemeId)
        }
      } catch {
        // 非 Tauri 环境或读配置失败：保留默认主题，不打扰用户
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  /**
   * 切主题同时写回配置存储。
   * 必须「读改写」：直接写空地址会抹掉用户已填的接口地址与模型名。
   */
  const changeTheme = useCallback((next: ThemeId) => {
    setTheme(next)
    void (async () => {
      try {
        const current = await getSettings()
        await saveSettings({ baseUrl: current.baseUrl, model: current.model, theme: next })
      } catch {
        // 写回失败不影响本次切换
      }
    })()
  }, [])

  function openSettings(from: SettingsSource) {
    setSettingsSource(from)
    setView('settings')
  }

  if (view === 'settings') {
    return (
      <Settings theme={theme} onThemeChange={changeTheme} onBack={() => setView(settingsSource)} />
    )
  }

  if (view === 'report' && birth) {
    return (
      <Report
        birth={birth}
        onBack={() => setView('home')}
        onOpenSettings={() => openSettings('report')}
      />
    )
  }

  return (
    <Home
      onSubmit={(b) => {
        setBirth(b)
        setView('report')
      }}
      onOpenSettings={() => openSettings('home')}
    />
  )
}
```

- [ ] **Step 5: 补 `src/styles/global.css`**

在文件末尾追加：

```css
.secondary-button {
  display: inline-block;
  min-height: 44px;
  padding: 0 14px;
  margin: 8px 8px 0 0;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
}
.secondary-button:disabled { opacity: 0.5; cursor: default; }
.settings-actions { display: flex; flex-wrap: wrap; margin-top: 12px; }
.field-note { font-size: 13px; color: var(--ink-2); margin-top: 12px; }
```

- [ ] **Step 6: 跑测试确认通过**

Run: `npx vitest run src/__tests__/settings-api.test.tsx src/__tests__/app-navigation.test.tsx`
Expected: PASS（新增用例通过，阶段一的导航回归用例仍通过）

- [ ] **Step 7: 类型检查与全量测试**

Run: `npm run build && npm test`
Expected: `tsc --noEmit` 无错；全部用例通过

- [ ] **Step 8: 提交**

```bash
git add src/ui/pages/Settings.tsx src/App.tsx src/styles/global.css src/__tests__/settings-api.test.tsx
git commit -m "feat(ui): 设置页模型配置与主题持久化"
```

**自检**：切主题不覆盖已填的接口地址与模型名；API key 只进钥匙串，不进配置存储；错误提示为中文。

---

### Task 8: 逐爻成卦等待动画与画像流式渲染

**Files:**
- Create: `src/ui/components/YaoBuildAnimation.tsx`
- Create: `src/ui/components/ProfileView.tsx`
- Modify: `src/ui/pages/Report.tsx`
- Modify: `src/styles/global.css`
- Modify: `src/__tests__/report-render.test.tsx`
- Create: `src/__tests__/yao-animation.test.tsx`
- Create: `src/__tests__/profile-view.test.tsx`

**Interfaces:**
- Consumes: Task 2 的 `splitSections` / `parseInline`、Task 6 的 `useChatStream`、Task 1 的 `buildProfileContext` 与 `buildProfileMessages`
- Produces:
  - `src/ui/components/YaoBuildAnimation.tsx`：`YaoBuildAnimation({ yao: Yao[]; intervalMs?: number; onDone?: () => void })`
  - `src/ui/components/ProfileView.tsx`：`ProfileView({ markdown: string })`

**注意**：`ProfileView` 不得硬编码画像小节标题。标题定义在 `src/llm/profile/sections.ts`，界面只按模型输出的 `## ` 分节渲染；取象内容（卦德、方位、家庭、身体、动物、植物、时令、色、说卦传原文）**不得**出现在这个组件里——界面取象守卫会扫 `src/ui/`。

- [ ] **Step 1: 写失败测试 `src/__tests__/yao-animation.test.tsx`**

```tsx
import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { YaoBuildAnimation } from '../ui/components/YaoBuildAnimation'
import { hexagramYao } from '../core/bagua'

describe('逐爻成卦动画', () => {
  it('初始只画一爻，随后逐爻增加', async () => {
    vi.useFakeTimers()
    const yao = hexagramYao(3, 6)
    render(<YaoBuildAnimation yao={yao} intervalMs={350} />)
    expect(screen.getByTestId('yao-count')).toHaveTextContent('1 爻')
    await act(async () => {
      vi.advanceTimersByTime(350)
    })
    expect(screen.getByTestId('yao-count')).toHaveTextContent('2 爻')
    await act(async () => {
      vi.advanceTimersByTime(350 * 4)
    })
    expect(screen.getByTestId('yao-count')).toHaveTextContent('6 爻')
    vi.useRealTimers()
  })

  it('六爻画完后回调 onDone', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<YaoBuildAnimation yao={hexagramYao(3, 6)} intervalMs={350} onDone={onDone} />)
    await act(async () => {
      vi.advanceTimersByTime(350 * 6)
    })
    expect(onDone).toHaveBeenCalled()
    vi.useRealTimers()
  })
})
```

- [ ] **Step 2: 写失败测试 `src/__tests__/profile-view.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileView } from '../ui/components/ProfileView'

describe('画像渲染', () => {
  it('按二级标题渲染成小节', () => {
    render(<ProfileView markdown={'## 核心性格\n\n外柔内刚。\n\n## 优势\n\n学习力强。'} />)
    expect(screen.getByText('核心性格')).toBeInTheDocument()
    expect(screen.getByText('外柔内刚。')).toBeInTheDocument()
    expect(screen.getByText('优势')).toBeInTheDocument()
  })

  it('没有标题时按普通段落渲染', () => {
    render(<ProfileView markdown={'就是一段话。'} />)
    expect(screen.getByText('就是一段话。')).toBeInTheDocument()
  })

  it('行内加粗渲染为粗体', () => {
    render(<ProfileView markdown={'这是**重点**内容'} />)
    expect(screen.getByText('重点').tagName).toBe('STRONG')
  })

  it('空内容不渲染任何段落', () => {
    const { container } = render(<ProfileView markdown={''} />)
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })
})
```

- [ ] **Step 3: 跑测试确认失败**

Run: `npx vitest run src/__tests__/yao-animation.test.tsx src/__tests__/profile-view.test.tsx`
Expected: FAIL，报模块找不到

- [ ] **Step 4: 实现 `src/ui/components/YaoBuildAnimation.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { trigramGeometry } from './hexagram-lines'
import type { Yao } from '../../core/bagua'

interface Props {
  yao: Yao[]
  /** 每爻间隔毫秒，默认 350 */
  intervalMs?: number
  onDone?: () => void
}

/**
 * 逐爻成卦：六爻自下而上依次画出。
 *
 * 只播一次：爻画完后固定停留，不再重播。
 */
export function YaoBuildAnimation({ yao, intervalMs = 350, onDone }: Props) {
  const [count, setCount] = useState(1)
  const doneRef = useRef(false)

  // 每 intervalMs 画一爻
  useEffect(() => {
    if (count >= yao.length) return
    const timer = window.setTimeout(() => {
      setCount((prev) => (prev + 1 > yao.length ? yao.length : prev + 1))
    }, intervalMs)
    return () => window.clearTimeout(timer)
  }, [count, yao.length, intervalMs])

  // 画完最后一爻后回调一次
  useEffect(() => {
    if (count >= yao.length && !doneRef.current) {
      doneRef.current = true
      onDone?.()
    }
  }, [count, yao.length, onDone])

  const shown = yao.slice(0, count)
  const geometry = trigramGeometry(shown, { width: 64, lineHeight: 5, gap: 6 })

  return (
    <div className="yao-build">
      <svg
        width={geometry.width}
        height={geometry.height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        role="img"
        aria-label="逐爻成卦"
        style={{ display: 'block', color: 'var(--ink)' }}
      >
        {geometry.lines.map((line, index) => (
          <rect
            key={index}
            x={line.x}
            y={line.y}
            width={line.width}
            height={line.height}
            fill="currentColor"
          />
        ))}
      </svg>
      <span className="yao-build-count" data-testid="yao-count">
        {count} 爻
      </span>
      <span className="yao-build-hint">正在成卦……</span>
    </div>
  )
}
```

- [ ] **Step 5: 实现 `src/ui/components/ProfileView.tsx`**

```tsx
import { Fragment } from 'react'
import { parseInline, splitSections } from '../../llm/sections'

interface Props {
  markdown: string
}

/** 把 Markdown 画像渲染成卷轴上的小节；行内只支持 **加粗** */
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
```

- [ ] **Step 6: 跑测试确认通过**

Run: `npx vitest run src/__tests__/yao-animation.test.tsx src/__tests__/profile-view.test.tsx`
Expected: PASS

- [ ] **Step 7: 改 `src/ui/pages/Report.tsx` 接入画像区**

把 `src/ui/pages/Report.tsx` 整体替换为：

```tsx
import { useEffect, useMemo, useState } from 'react'
import { calculateAge, calculateLifeNumber } from '../../core/life-number'
import { getGua, hexagramYao } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import { relationOf } from '../../core/wuxing'
import { buildProfileContext } from '../../core/context'
import { buildProfileMessages } from '../../llm/prompts'
import { hasApiKey } from '../../llm/client'
import { useChatStream } from '../hooks/useChatStream'
import { Hexagram, Trigram } from '../components/Hexagram'
import { YaoBuildAnimation } from '../components/YaoBuildAnimation'
import { ProfileView } from '../components/ProfileView'
import type { Birth } from '../types'

interface Props {
  birth: Birth
  onBack: () => void
  onOpenSettings: () => void
}

/** 除 8 的余数文案：余 0 时说明「余 0 作 8」，否则给出实际余数（二选一，不叠加） */
function remainderText(n: number): string {
  const r = n % 8
  return r === 0 ? '余 0 作 8' : `余 ${r}`
}

/**
 * 归元过程链：反复把各位相加到个位，收集每一步（含起点与终点）。
 * core 的 digitalRoot 是模块私有函数且只返回终值，这里是展示层的同一算法展开。
 */
function digitalRootChain(n: number): number[] {
  const chain = [n]
  let v = n
  while (v >= 10) {
    v = String(v)
      .split('')
      .reduce((acc, d) => acc + Number(d), 0)
    chain.push(v)
  }
  return chain
}

export function Report({ birth, onBack, onOpenSettings }: Props) {
  const { year, month, day, gender } = birth

  // 派生数据必须 memo：否则每次渲染都是新对象，
  // 下游 contextText 会跟着变，画像会被反复重新生成。
  const derived = useMemo(() => {
    const result = calculateLifeNumber(year, month, day)
    const age = calculateAge(year, month, day)
    const innateXiang = getXiang(result.innate)
    const acquiredXiang = getXiang(result.acquired)
    const relation = relationOf(innateXiang.element.value, acquiredXiang.element.value)
    const hexagram = getHexagramByCombined(result.combined)
    return { result, age, innateXiang, acquiredXiang, relation, hexagram }
  }, [year, month, day])

  const { result, age, innateXiang, acquiredXiang, relation, hexagram } = derived

  const contextText = useMemo(
    () =>
      buildProfileContext({
        result,
        age,
        gender,
        innateXiang,
        acquiredXiang,
        relation,
        hexagram,
      }),
    [result, age, gender, innateXiang, acquiredXiang, relation, hexagram],
  )

  const { text, status, error, start: startStream } = useChatStream()
  const [needKey, setNeedKey] = useState(false)
  const [animationDone, setAnimationDone] = useState(false)

  // 进入报告页：有 key 就开始生成，没有就引导去设置
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const has = await hasApiKey()
        if (!alive) return
        if (has) {
          setNeedKey(false)
          startStream(buildProfileMessages(contextText))
        } else {
          setNeedKey(true)
        }
      } catch {
        if (alive) setNeedKey(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [contextText, startStream])

  const innateGua = getGua(result.innate)
  const acquiredGua = getGua(result.acquired)
  const innateElement = innateXiang.element.value
  const acquiredElement = acquiredXiang.element.value
  const rootChain = digitalRootChain(result.sum)

  return (
    <div className="page">
      <header className="topbar">
        <button className="topbar-link" onClick={onBack}>
          返回
        </button>
        <span className="topbar-title">生命数字</span>
        <button className="topbar-link" onClick={onOpenSettings}>
          设置
        </button>
      </header>

      <main className="report">
        <p className="report-meta">
          {year}年{month}月{day}日 · {gender} · {age} 周岁
        </p>

        <div className="report-number">{result.combined}</div>
        <div className="report-hexname">{hexagram.name}</div>

        <div className="gua-pair">
          <div className="gua-card">
            <Trigram number={innateGua.number} label={`${innateGua.name}卦`} />
            <div className="gua-name">{innateGua.name}</div>
            <div className="gua-meta">先天 · {innateElement}</div>
          </div>

          <div className="gua-relation">
            <div className="gua-relation-text">{relation.wuxingText}</div>
            <div className="gua-relation-sub">{relation.relation}</div>
          </div>

          <div className="gua-card">
            <Trigram number={acquiredGua.number} label={`${acquiredGua.name}卦`} />
            <div className="gua-name">{acquiredGua.name}</div>
            <div className="gua-meta">后天 · {acquiredElement}</div>
          </div>
        </div>

        <div className="hexagram-block">
          <Hexagram
            yao={hexagramYao(result.acquired, result.innate)}
            label={`${hexagram.name}卦`}
          />
          <div className="hexagram-caption">
            上{acquiredGua.name}下{innateGua.name}
          </div>
        </div>

        <h2 className="section-title">推演过程</h2>
        <ol className="steps">
          <li>
            {result.digits.join(' + ')} = {result.sum}
          </li>
          <li>
            先天数：{result.sum} ÷ 8 {remainderText(result.sum)} → {result.innate}（{innateGua.name}）
          </li>
          <li>归元：{rootChain.join(' → ')}</li>
          <li>
            后天数：{result.root} ÷ 8 {remainderText(result.root)} → {result.acquired}（{acquiredGua.name}）
          </li>
          <li>
            组合数：{result.combined} → 上{acquiredGua.name}下{innateGua.name} = {hexagram.name}
          </li>
        </ol>

        <h2 className="section-title">人物画像</h2>
        {needKey ? (
          <div className="profile-empty">
            <p>还没有配置 API key，无法生成画像。</p>
            <button className="secondary-button" onClick={onOpenSettings}>
              去设置
            </button>
          </div>
        ) : (
          <>
            {!animationDone && (
              <YaoBuildAnimation
                yao={hexagramYao(result.acquired, result.innate)}
                onDone={() => setAnimationDone(true)}
              />
            )}
            {animationDone && (
              <>
                <ProfileView markdown={text} />
                {status === 'streaming' && <p className="profile-status">正在写……</p>}
                {status === 'error' && (
                  <div className="profile-error">
                    <p>{error}</p>
                    <button
                      className="secondary-button"
                      onClick={() => startStream(buildProfileMessages(contextText))}
                    >
                      重新生成
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
```

- [ ] **Step 8: 改 `src/__tests__/report-render.test.tsx`，把模型调用 mock 掉**

在文件顶部（所有 import 之后）加：

```tsx
vi.mock('../llm/client', async () => {
  const actual = await vi.importActual<typeof import('../llm/client')>('../llm/client')
  return {
    ...actual,
    hasApiKey: vi.fn(async () => false),
    streamChat: vi.fn(async () => {}),
  }
})
```

并把第一行 import 改成：

```tsx
import { describe, it, expect, vi } from 'vitest'
```

（`vi` 是新增的，其余 import 不变。）

理由：报告页现在会调 `hasApiKey()`，不 mock 的话 jsdom 里没有 Tauri 运行时，异步状态更新会在测试结束后触发 React 的 act 警告，测试不稳定。

- [ ] **Step 9: 补 `src/styles/global.css`**

```css
.yao-build { display: flex; flex-direction: column; align-items: center; margin: 24px 0; }
.yao-build-count { font-size: 12px; color: var(--ink-2); margin-top: 12px; }
.yao-build-hint { font-size: 12px; letter-spacing: 0.2em; color: var(--ink-2); margin-top: 4px; }
.profile { margin-top: 8px; }
.profile-section { margin-top: 20px; }
.profile-heading { font-size: 15px; letter-spacing: 0.2em; color: var(--accent); font-weight: 600; margin: 0 0 6px; }
.profile-paragraph { font-size: 15px; line-height: 1.9; margin: 0 0 10px; }
.profile-status { font-size: 12px; color: var(--ink-2); }
.profile-empty { font-size: 15px; color: var(--ink-2); }
.profile-error { font-size: 13px; color: var(--accent); }
```

- [ ] **Step 10: 跑全量测试与构建**

Run: `npm test && npm run build`
Expected: 全部用例通过；`tsc --noEmit` 与 `vite build` 成功

- [ ] **Step 11: 提交**

```bash
git add src/ui/components/YaoBuildAnimation.tsx src/ui/components/ProfileView.tsx src/ui/pages/Report.tsx src/styles/global.css src/__tests__/report-render.test.tsx src/__tests__/yao-animation.test.tsx src/__tests__/profile-view.test.tsx
git commit -m "feat(ui): 逐爻成卦等待动画与画像流式渲染"
```

**自检**：动画只播一次；画像分节渲染不出取象字段；界面 DOM 里没有方位、卦德、家庭、身体、动物、植物、时令这些字样。

---

### Task 9: 追问面板

**Files:**
- Create: `src/ui/panels/FollowUpPanel.tsx`
- Modify: `src/ui/pages/Report.tsx`
- Modify: `src/styles/global.css`
- Create: `src/__tests__/follow-up-panel.test.tsx`

**Interfaces:**
- Consumes: Task 1 的 `buildFollowUpMessages` / `trimHistory`、Task 6 的 `useChatStream`
- Produces:
  - `src/ui/panels/FollowUpPanel.tsx`：`FollowUpPanel({ open: boolean; onClose(): void; contextText: string; profileText: string })`

- [ ] **Step 1: 写失败测试 `src/__tests__/follow-up-panel.test.tsx`**

```tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FollowUpPanel } from '../ui/panels/FollowUpPanel'
import { streamChat } from '../llm/client'

vi.mock('../llm/client', () => ({
  streamChat: vi.fn(),
  newRequestId: () => 'req-1',
}))

const mocked = vi.mocked(streamChat)

describe('追问面板', () => {
  it('关闭时不渲染任何内容', () => {
    const { container } = render(
      <FollowUpPanel
        open={false}
        onClose={() => {}}
        contextText="【基本事实】……"
        profileText="## 核心性格\n……"
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('打开时显示输入框与提问按钮', () => {
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像" />,
    )
    expect(screen.getByLabelText('追问输入')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '提问' })).toBeInTheDocument()
  })

  it('提问后把问题、上下文与画像一起发给模型', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像正文" />,
    )
    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '我适合做什么？' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(mocked).toHaveBeenCalled()
    })
    const messages = mocked.mock.calls[0][0].messages
    expect(messages[messages.length - 1]).toEqual({ role: 'user', content: '我适合做什么？' })
    expect(messages.some((m) => m.content.includes('【基本事实】'))).toBe(true)
    expect(messages.some((m) => m.content.includes('画像正文'))).toBe(true)
  })

  it('模型回答后显示在面板里', async () => {
    mocked.mockImplementation(async (_request, callbacks) => {
      callbacks.onChunk('答：可以')
      callbacks.onDone()
    })
    render(
      <FollowUpPanel open onClose={() => {}} contextText="【基本事实】……" profileText="画像" />,
    )
    fireEvent.change(screen.getByLabelText('追问输入'), { target: { value: '问题一' } })
    fireEvent.click(screen.getByRole('button', { name: '提问' }))
    await waitFor(() => {
      expect(screen.getByText('答：可以')).toBeInTheDocument()
    })
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/follow-up-panel.test.tsx`
Expected: FAIL，报模块找不到

- [ ] **Step 3: 实现 `src/ui/panels/FollowUpPanel.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { buildFollowUpMessages, trimHistory } from '../../llm/prompts'
import type { ChatMessage } from '../../llm/types'
import { useChatStream } from '../hooks/useChatStream'

interface Props {
  open: boolean
  onClose(): void
  /** 送模型的取象与卦象上下文 */
  contextText: string
  /** 已经生成的画像正文 */
  profileText: string
}

/** 从报告页底部滑出的追问面板 */
export function FollowUpPanel({ open, onClose, contextText, profileText }: Props) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const { text, status, error, start } = useChatStream()
  const answeredRef = useRef<string | null>(null)

  // 回答完成后写回消息列表，供下一轮当上下文
  useEffect(() => {
    if (status === 'done' && text && text !== answeredRef.current) {
      answeredRef.current = text
      setMessages((prev) => [...prev, { role: 'assistant', content: text }])
    }
  }, [status, text])

  if (!open) return null

  function ask() {
    const q = question.trim()
    if (!q || status === 'streaming') return
    const payload = buildFollowUpMessages({
      contextText,
      profileText,
      history: trimHistory(messages),
      question: q,
    })
    setMessages((prev) => [...prev, { role: 'user', content: q }])
    setQuestion('')
    start(payload)
  }

  return (
    <div className="followup" role="dialog" aria-label="追问">
      <div className="followup-head">
        <span className="followup-title">继续追问</span>
        <button className="topbar-link" onClick={onClose}>
          收起
        </button>
      </div>

      <div className="followup-log">
        {messages.map((m, index) => (
          <p className={m.role === 'user' ? 'followup-q' : 'followup-a'} key={index}>
            {m.content}
          </p>
        ))}
        {status === 'streaming' && text && <p className="followup-a">{text}</p>}
        {status === 'streaming' && !text && <p className="followup-status">正在回答……</p>}
        {status === 'error' && <p className="followup-status">回答失败：{error}</p>}
      </div>

      <div className="followup-input">
        <input
          className="field-input"
          type="text"
          aria-label="追问输入"
          placeholder="继续追问这个卦象"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') ask()
          }}
        />
        <button className="primary-button followup-send" onClick={ask}>
          提问
        </button>
      </div>
    </div>
  )
}
```

**注意**：`useEffect` 必须写在 `if (!open) return null` **之前**（React 规则：Hook 不能条件调用）。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/follow-up-panel.test.tsx`
Expected: PASS

- [ ] **Step 5: 接入 `src/ui/pages/Report.tsx`**

在 `src/ui/pages/Report.tsx` 里加 import：

```tsx
import { useEffect, useMemo, useState } from 'react'
import { FollowUpPanel } from '../panels/FollowUpPanel'
```

（第一行 import 已经在 Task 8 写好了 `useEffect, useMemo, useState`，这里只补 `FollowUpPanel` 一行。）

在组件里加状态：

```tsx
  const [followUpOpen, setFollowUpOpen] = useState(false)
```

在画像区之后、`</main>` 之前插入：

```tsx
        <button className="secondary-button" onClick={() => setFollowUpOpen(true)}>
          继续追问
        </button>
      </main>

      <FollowUpPanel
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        contextText={contextText}
        profileText={text}
      />
    </div>
```

**注意**：「导出 PDF」按钮本阶段不加，阶段三统一补，避免留死按钮。

- [ ] **Step 6: 补 `src/styles/global.css`**

```css
.followup {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-top: 1px solid var(--line);
  padding: 12px 16px 16px;
  z-index: 20;
}
.followup-head { display: flex; align-items: center; justify-content: space-between; }
.followup-title { font-size: 13px; letter-spacing: 0.25em; color: var(--ink-2); }
.followup-log { flex: 1; overflow-y: auto; margin: 8px 0; }
.followup-q { font-size: 15px; line-height: 1.8; margin: 0 0 6px; }
.followup-a { font-size: 15px; line-height: 1.8; margin: 0 0 6px; color: var(--ink-2); }
.followup-status { font-size: 12px; color: var(--ink-2); }
.followup-input { display: flex; gap: 8px; align-items: center; }
.followup-send { margin: 0; padding: 0 18px; }
```

`--surface` 是主题里已定义的变量（`src/ui/theme/theme.css`），不要用 `--paper`（不存在）。

- [ ] **Step 7: 跑全量测试与构建**

Run: `npm test && npm run build`
Expected: 全部通过

- [ ] **Step 8: 提交**

```bash
git add src/ui/panels/FollowUpPanel.tsx src/ui/pages/Report.tsx src/styles/global.css src/__tests__/follow-up-panel.test.tsx
git commit -m "feat(ui): 报告页追问面板与多轮对话"
```

**自检**：对话历史按 8 轮裁剪；追问上下文包含画像正文；面板关闭时不渲染任何 DOM。

---

### Task 10: 收口：错误处理、跨平台复核与文档

**Files:**
- Modify: `src/__tests__/report-render.test.tsx`
- Modify: `CLAUDE.md`
- Modify: `docs/superpowers/specs/2026-12-04-life-number-app-design.md`

**Interfaces:**
- Consumes: Task 3–9 的全部产出
- Produces: 错误态有测试覆盖的报告页、跨平台复核记录、更新后的项目文档

- [ ] **Step 1: 在 `src/__tests__/report-render.test.tsx` 补错误态用例**

Task 8 已经把 `../llm/client` mock 成 `hasApiKey → false`。在同一个 `describe` 里追加：

```tsx
  it('没有配置 API key 时显示去设置引导，不发起模型请求', async () => {
    const { container } = renderReport(1990, 5, 15)
    expect(container.textContent).toContain('还没有配置 API key')
    expect(container.querySelector('.profile-empty button')?.textContent).toBe('去设置')
  })
```

再补一个「配置了 key 就发起生成」的用例。`hasApiKey` 的 mock 是模块级的，
所以另建一个文件，让它固定返回 true：

新建 `src/__tests__/report-profile-flow.test.tsx`：

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Report } from '../ui/pages/Report'

const streamChat = vi.fn(async () => {})

vi.mock('../llm/client', async () => {
  const actual = await vi.importActual<typeof import('../llm/client')>('../llm/client')
  return {
    ...actual,
    hasApiKey: vi.fn(async () => true),
    streamChat: (...args: unknown[]) => streamChat(...args),
  }
})

describe('报告页画像流程', () => {
  it('配置了 key 时发起一次生成请求', async () => {
    render(
      <Report
        birth={{ year: 1990, month: 5, day: 15, gender: '男' }}
        onBack={() => {}}
        onOpenSettings={() => {}}
      />,
    )
    await waitFor(() => {
      expect(streamChat).toHaveBeenCalledTimes(1)
    })
    const messages = streamChat.mock.calls[0][0].messages
    expect(messages[0].role).toBe('system')
    expect(messages[1].content).toContain('【基本事实】')
  })
})
```

- [ ] **Step 2: 跑测试确认通过**

Run: `npx vitest run src/__tests__/report-render.test.tsx src/__tests__/report-profile-flow.test.tsx`
Expected: PASS

若失败，按实际渲染结构调整断言文案（要求：引导文案必须包含「API key」三个字，且有一个叫「去设置」的按钮）。

- [ ] **Step 3: 全量验证**

```bash
npm test
npm run build
cd src-tauri && cargo test && cargo build
```

Expected：前端全部用例 PASS；`tsc --noEmit` 与 `vite build` 成功；Rust 单测全部 PASS；`cargo build` 成功。

- [ ] **Step 4: 复核跨平台约束**

逐条检查并在必要时修正：

1. `src-tauri/Cargo.toml` 中 `keyring` 只在 `cfg(not(target_os = "android"))` 下生效，`android-native-keyring-store` 只在 Android 下生效。
2. 前端代码里没有 `navigator.userAgent` 之类的平台判断。
3. `src/ui/` 下没有任何取象字段字样。自查命令：

```bash
grep -rn "方位\|卦德\|家庭\|身体\|动物\|植物\|时令\|说卦传" src/ui/ || echo "界面无取象字段"
```

4. 界面里没有卦象字符：

```bash
grep -rn "☰\|☱\|☲\|☳\|☴\|☵\|☶\|☷" src/ || echo "无卦象字符"
```

5. `src/` 里没有 `any`：

```bash
grep -rn ": any\|as any\|<any>" src/ || echo "无 any"
```

三条命令都必须只输出「无…」的提示行。

- [ ] **Step 5: 更新 `CLAUDE.md`**

在「架构」一节补上：

```markdown
### 模型接入（src/llm/、src-tauri/src/llm/）
- `prompts.ts` — 系统提示词与画像/追问消息构造
- `sections.ts` — Markdown 分节与行内加粗解析（不引第三方 Markdown 库）
- `client.ts` — 前端调 Tauri 命令、订阅流式事件
- `providers.ts` — 服务商接口地址预设
- Rust 侧 `llm/request.rs` — 请求构造；`llm/sse.rs` — SSE 增量解析；`llm/client.rs` — 流式代理

### 持久化
- API key → 系统钥匙串（桌面 `keyring` v1；Android `keyring-core` + `android-native-keyring-store`）
- 接口地址、模型名、主题 → `tauri-plugin-store`
- 测算结果、画像正文、对话历史一律只在内存，不持久化
```

在「关键约定」补：

```markdown
- 流式事件：`llm://chunk` / `llm://done` / `llm://error`，requestId 由前端生成并随命令传入
- Rust 命令参数与前端字段一律 camelCase
```

- [ ] **Step 6: 更新设计文档状态**

把 `docs/superpowers/specs/2026-12-04-life-number-app-design.md` 顶部的

```
> 状态：待评审
```

改成

```
> 状态：阶段一、阶段二已实施
```

并在第 13 节「已知取舍与待确认」末尾补一条：

```markdown
- 阶段二实现要点：requestId 由前端生成（避免漏首个 chunk）；Android 钥匙串走 `keyring-core` + `android-native-keyring-store`，`keyring` v1 不支持 Android；PDF 导出在阶段三补齐
```

- [ ] **Step 7: 提交**

```bash
git add -A
git commit -m "docs: 阶段二收口：跨平台复核与文档更新"
```

**自检**：三条自查命令都无违规输出；`CLAUDE.md` 与设计文档已反映阶段二结构；`git status --short --untracked-files=all` 干净。

---

## 阶段二不做什么（留给阶段三）

- PDF 导出（截图式）、保存对话框、`tauri-plugin-dialog` 与 `tauri-plugin-fs`
- macOS 实测、`tauri build` 打 `.app` / `.dmg`
- Android APK 构建与真机验证
- Windows 构建验证

## 执行方式

本计划按 `superpowers:subagent-driven-development` 执行：每个任务派一个全新的实现者子智能体（worker），完成后派任务评审子智能体（verifier），有问题则开修复轮并复审。子智能体不执行 `git push`，推送由控制器在阶段二验收通过后统一执行。
