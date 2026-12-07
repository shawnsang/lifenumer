# CLAUDE.md

本文件为在此仓库工作时提供指引。

## 项目类型

生命数字本地应用：Tauri 2 + React 19 + TypeScript。输入出生日期与性别，本地计算生命数字与卦象，由大模型流式生成人物画像，支持对话式追问与 PDF 导出。

支持平台：Windows、macOS、Android。iOS 暂不构建，代码不得写死平台。

## 开发命令

```bash
npm install          # 安装依赖
npm test             # Vitest 单元测试
npm run build        # 类型检查 + 前端构建
npm run tauri dev    # 启动桌面应用（首次编译 Rust 需数分钟）
npm run tauri build  # 打包桌面应用
npm run tauri android build  # 打包 Android APK（需 Android Studio 与 SDK）
```

## 架构

### 计算与知识（src/core/，纯 TypeScript，可单测）
- `life-number.ts` — 生命数字计算、日期校验、周岁年龄
- `bagua.ts` — 八卦结构：数序、卦名、三爻
- `xiang/` — 《说卦传》取象数据，**按维度拆成多个文件**（`virtue.ts` 卦德、`element.ts` 五行、`direction.ts` 方位、`family.ts` 家庭、`body.ts` 身体、`animal.ts` 动物、`plant.ts` 植物、`season.ts` 时令、`color.ts` 色、`quotes.ts` 原文、`labels.ts` 维度标签、`sources.ts` 出处常量、`types.ts` 类型、`index.ts` 组装入口），每条带出处标注
- `context.ts` / `context-structure.ts` — 送给大模型的上下文文本与六个小节标题（不含体用关系）
- `wuxing.ts` — 五行生克与体用关系（体用取自动爻变卦，生命数字没有变卦，报告页与提示词都不使用）
- `hexagrams.ts` — 六十四卦：卦名、卦辞、大象传、现代意象

### 模型侧（src/llm/）
- `types.ts` — 对话消息与设置类型
- `profile/sections.ts` — 画像输出小节（标题 + 写作要求）
- `profile/rules.ts` — 提示词规则条目（依据边界、语气、禁区）
- `prompts.ts` — **只负责把上面的数据拼成提示词**，不写具体内容
- `sections.ts` — 画像 Markdown 分节与行内标记解析

### 模型接入（src/llm/、src-tauri/src/llm/）
- `prompts.ts` — 系统提示词与画像/追问消息构造
- `sections.ts` — Markdown 分节与行内加粗解析（不引第三方 Markdown 库）
- `client.ts` — 前端调 Tauri 命令、订阅流式事件
- `providers.ts` — 服务商接口地址预设
- Rust 侧 `llm/request.rs` — 请求构造；`llm/sse.rs` — SSE 增量解析；`llm/client.rs` — 流式代理

### 界面（src/ui/）
- `theme/` — 三套主题（宣纸墨色、玄黑夜金、青瓷淡彩）
- `components/` — SVG 卦象组件；`MarkdownBody.tsx` 是模型 Markdown 的统一渲染入口（画像与追问回答共用）
- `pages/` — 首页、报告页、设置页
- `panels/` — 报告页内嵌的追问对话框（`FollowUpChat`）

### 持久化
- API key → 系统钥匙串（桌面 `keyring` v1；Android `keyring-core` + `android-native-keyring-store`）
- 接口地址、模型名、主题 → `tauri-plugin-store`
- 测算结果、画像正文、对话历史一律只在内存，不持久化

### 关键约定
- 计算公式：先天数 = 出生日期各位数字之和 % 8（余 0 作 8）；后天数 = 数字和归元到个位后 % 8（余 0 作 8）；组合数 = 先天数与后天数拼接
- 组合数解卦：组合数首位先天数作上卦，末位后天数作下卦
- 卦象一律用 SVG 线条绘制，不用 ☰ 这类字符
- 取象数据主要作大模型的知识底座；仅首页八卦环作物象与颜色提示，报告页不展示
- **内容文件化**：取象知识、画像结构、写作规则都分类存放在独立代码文件里，方便持续优化与扩充；提示词只由这些文件拼装，不把内容写死在提示词里
- 年龄与性别只作生活语境：据此调整解读尺度与措辞，同一生命数字不同年龄要给出不同说明；不把年龄说成卦象本身的含义，不做命理大运推断
- 不适用的小节（如婴幼儿的「事业」）由模型整节省略，解析与界面不依赖固定小节数量
- 组合卦不重复出图：先天、后天两卦各自给出后，不再画一遍六爻
- 不缓存测算结果与对话记录
- 流式事件：`llm://chunk` / `llm://done` / `llm://error`，requestId 由前端生成并随命令传入
- Rust 命令参数与前端字段一律 camelCase
- 首页八卦环按后天八卦方位固定排布（北在上，顺时针：坎、艮、震、巽、离、坤、兑、乾），不自转
- 首页星图为 28 宿真实星位（Wikidata / Hipparcos J2000）+ 宿内连线（Stellarium 中国星官）；北斗按真实比例，随节气旋转，斗口不封
- 节气与斗柄方位在 `src/core/solar-term.ts`（Meeus 低精度太阳视黄经 + 传统月建规则，非星历实测）；未填日期用今天，填了用出生日期
- 星图坐标按未旋转投影，整片天的旋转只交给 CSS `transform`，不要在坐标里再烘焙一次旋转
- 移动端顶栏要避开系统状态栏：页面统一用 `--safe-area-top` / `--safe-area-bottom` 两个 CSS 变量（`env(safe-area-inset-*)`；老版本 Android WebView 读不到，由 `src-tauri/gen/android/.../MainActivity.kt` 把真实内边距写进同名变量兜底），顶栏高度与页面底部内边距跟这两个变量走
- 追问直接嵌在报告页里（`FollowUpChat`），输入问题按回车即答，不再用底部弹出的面板，也就没有唤出/收起入口
- 追问回答不加卡片外框、不做内层滚动：内容按页面自然流式展开
- 模型输出的 Markdown 统一由 `MarkdownBody` 渲染（`##` 分节 + `**加粗**`），画像与追问回答表现一致

## 设计文档

- `docs/superpowers/specs/2026-12-04-life-number-app-design.md` — 完整设计
- `docs/superpowers/plans/` — 分阶段实施计划
