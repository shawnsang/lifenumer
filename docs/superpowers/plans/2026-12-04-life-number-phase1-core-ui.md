> **规范更新（2026-12-05）**：本计划保留当时的任务记录与验收结果；其中组合数解卦方向旧约定已被 [`docs/superpowers/specs/2026-12-05-report-hexagram-and-local-profile-design.md`](../specs/2026-12-05-report-hexagram-and-local-profile-design.md) 取代。后续实现与规范以该设计为当前权威。

# 生命数字本地应用 · 阶段一：核心与本地界面 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出一个不联网就能用的本地应用：输入出生日期和性别，本地算出生命数字、组合卦名、先天卦与后天卦、五行关系，并在报告页上展示推演过程。

**Architecture:** Tauri 2 提供外壳与打包，React 19 + TypeScript 负责界面。全部计算与知识数据放在 `src/core/` 下的纯 TypeScript 模块里，不依赖 UI、可单测。阶段一没有 IPC、不引入任何 Tauri 插件，状态全在内存。

**Tech Stack:** Tauri 2.x（Rust）、React 19、TypeScript、Vite、Vitest、Node 24、Rust 1.95。

## Global Constraints

以下要求来自设计文档 `docs/superpowers/specs/2026-12-04-life-number-app-design.md`，每个任务都隐含包含：

- **计算公式（不得改动）**：先天数 = 出生日期各位数字之和 % 8，余 0 作 8；后天数 = 数字和反复相加到个位（归元数）后 % 8，余 0 作 8；组合数 = 先天数与后天数拼成的两位字符串；年龄 = 周岁，未过生日减 1。
- **组合数解卦**：先天数作下卦（内卦），后天数作上卦（外卦）。
- **不做年龄阶段模型**：年龄只作为事实显示，不参与任何阶段划分。
- **取象数据只作知识底座，不在界面上展示**：阶段一界面上不出现方位、卦德、家庭、身体、动物、植物、时令这些取象字段。界面上与卦相关的只有卦名、卦象线条、五行。
- **平台**：Windows、macOS、Android。阶段一不构建 iOS，代码不得写死平台。
- **主题三套**：宣纸墨色、玄黑夜金、青瓷淡彩，色值见 Task 7。
- **卦象一律用 SVG 线条绘制**，爻自下而上排列；禁止使用 ☰☱☲☳☴☵☶☷ 这类字符。
- **字体栈**：`"Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif`。
- **移动优先**：基准宽度 375px，单列布局，触控目标不小于 44px，正文 15px，辅助文字不小于 12px。
- **界面文案全部中文**，不使用英文占位文案。
- **每个任务结束做一次本地提交**（Task 1 先初始化仓库并推送首 commit）。推送到 GitHub 由执行方在任务验收通过后统一进行，子智能体不执行 `git push`。
- **不缓存测算结果**：阶段一不写任何本地存储。

## 后续阶段（不在本计划范围）

- 阶段二：Rust 模型代理与 SSE 流式、钥匙串存 API key、设置页 API 配置、逐爻成卦等待动画、画像分节渲染、追问面板、`tauri-plugin-store` 持久化主题。
- 阶段三：PDF 导出（截图式）、macOS 实测、Android APK 构建、Windows 构建配置。

---

### Task 1: 项目脚手架

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `index.html`（覆盖现有文件）
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles/global.css`
- Create: `src/vite-env.d.ts`（内容为 `/// <reference types="vite/client" />`）
- Create: `scripts/make-icon.mjs`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/build.rs`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/capabilities/default.json`
- Create: `src-tauri/src/main.rs`
- Create: `src-tauri/src/lib.rs`
- Modify: `.gitignore`
- Delete: `app.js`、`app.json`、`app.wxss`、`docs/plans/2026-05-03-life-number-app-design.md`、`docs/plans/2026-05-03-life-number-app-implementation.md`

**Interfaces:**
- Consumes: 无（首个任务）
- Produces: 可运行的 Tauri + React 空壳；`npm test`、`npm run build`、`npm run tauri dev` 三个命令可用；`src/core/`、`src/ui/`、`src/__tests__/` 目录就位

- [ ] **Step 1: 补 .gitignore 并清理旧文件**

先补 `.gitignore`，否则后面的首次提交会把 `.superpowers/` 里的头脑风暴效果图与执行账本一起提交进去。在 `.gitignore` 末尾追加：

```
# 头脑风暴效果图与执行账本
.superpowers/
```

再用可恢复删除工具清掉旧代码、旧方案文档和上一次留下的残缺依赖目录。这些文件不进入 git 历史：

```bash
cd /Users/shawnsang/workroom/lifenumber
/Users/shawnsang/.minimax/bin/mavis-trash -- app.js app.json app.wxss docs/plans/2026-05-03-life-number-app-design.md docs/plans/2026-05-03-life-number-app-implementation.md node_modules
```

预期：`ls -A` 里不再有 `app.js`、`app.json`、`app.wxss`、`node_modules`，`docs/` 下只剩 `superpowers/`。

- [ ] **Step 2: 初始化 git 仓库、首次提交并推送**

先确认 git 身份已配置，否则提交会失败：

```bash
git config user.name
git config user.email
```

若任一为空，设置后再继续：

```bash
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"
```

初始化并提交：

```bash
git init
git add -A
git commit -m "chore: 初始状态（设计文档、实施计划与 CLAUDE.md）"
```

关联 GitHub 远程仓库并推送：

```bash
git remote add origin git@github.com:shawnsang/lifenumer.git
git push -u origin HEAD
```

预期：推送成功，`git ls-remote origin` 能看到 `HEAD` 与分支引用。若报 `Permission denied (publickey)`，说明本机 SSH key 未加到 GitHub 账号，先处理 SSH 配置再重试。

- [ ] **Step 3: 创建 package.json**

```json
{
  "name": "life-number-app",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "tauri": "tauri"
  }
}
```

- [ ] **Step 4: 安装依赖**

```bash
npm install react react-dom @tauri-apps/api
npm install -D vite @vitejs/plugin-react typescript vitest @types/react @types/react-dom @tauri-apps/cli jsdom @testing-library/react @testing-library/jest-dom
```

- [ ] **Step 5: 创建 vite.config.ts**

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { target: 'safari13' },
  test: {
    environment: 'jsdom',
    include: ['src/__tests__/**/*.test.{ts,tsx}'],
  },
})
```

`include` 必须同时匹配 `.tsx`，否则后续任务的组件测试会被静默跳过而 `vitest run` 仍返回 0。`environment: 'jsdom'` 是组件测试的前提。

- [ ] **Step 6: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 7: 覆盖 index.html**

```html
<!doctype html>
<html lang="zh-CN" data-theme="xuanzhi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>生命数字</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 8: 创建前端入口**

`src/main.tsx`：

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/global.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

`src/App.tsx`（阶段一临时空壳，Task 8 换成正式实现）：

```tsx
export default function App() {
  return <main className="app">生命数字</main>
}
```

`src/styles/global.css`：

```css
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body, #root { height: 100%; }
body {
  font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif;
  font-size: 15px;
  background: var(--bg);
  color: var(--ink);
  -webkit-tap-highlight-color: transparent;
}
button { cursor: pointer; border: none; background: none; font: inherit; color: inherit; }
input { border: none; outline: none; background: none; font: inherit; color: inherit; }
```

- [ ] **Step 9: 创建图标生成脚本**

Tauri 打包需要图标文件。仓库里没有图片资源，用脚本生成一张 1024×1024 的 PNG（宣纸底、朱砂印、印内三道横线），再交给 Tauri CLI 切成各尺寸。

`scripts/make-icon.mjs`：

```js
import { deflateSync, crc32 } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SIZE = 1024
const PAPER = [243, 238, 228]
const SEAL = [179, 49, 43]

const px = new Uint8Array(SIZE * SIZE * 4)
const put = (x, y, [r, g, b]) => {
  const i = (y * SIZE + x) * 4
  px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255
}

for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) put(x, y, PAPER)

const X0 = 232, Y0 = 232, SIDE = 560, R = 96
for (let y = Y0; y < Y0 + SIDE; y++) {
  for (let x = X0; x < X0 + SIDE; x++) {
    const dx = Math.max(X0 + R - x, 0, x - (X0 + SIDE - 1 - R))
    const dy = Math.max(Y0 + R - y, 0, y - (Y0 + SIDE - 1 - R))
    if (dx * dx + dy * dy <= R * R) put(x, y, SEAL)
  }
}

for (const top of [372, 484, 596]) {
  for (let y = top; y < top + 56; y++) for (let x = 332; x < 332 + 360; x++) put(x, y, PAPER)
}

const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body) >>> 0)
  return Buffer.concat([len, body, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6

const stride = SIZE * 4 + 1
const raw = Buffer.alloc(stride * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * stride] = 0
  Buffer.from(px.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * stride + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src-tauri/icons/source.png')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, png)
console.log('written', out)
```

生成并切图：

```bash
node scripts/make-icon.mjs
npx tauri icon src-tauri/icons/source.png
```

- [ ] **Step 10: 创建 Tauri 后端骨架**

`src-tauri/Cargo.toml`：

```toml
[package]
name = "life-number-app"
version = "0.1.0"
edition = "2021"

[lib]
name = "life_number_app_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[[bin]]
name = "life-number-app"
path = "src/main.rs"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

`src-tauri/build.rs`：

```rust
fn main() {
    tauri_build::build()
}
```

`src-tauri/tauri.conf.json`：

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "生命数字",
  "version": "0.1.0",
  "identifier": "com.lifenumber.app",
  "build": {
    "beforeDevCommand": "npm run dev",
    "devUrl": "http://localhost:1420",
    "beforeBuildCommand": "npm run build",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [
      { "title": "生命数字", "width": 420, "height": 860, "resizable": true }
    ],
    "security": {
      "csp": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src ipc: http://ipc.localhost"
    }
  },
  "bundle": {
    "active": true,
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico"
    ]
  }
}
```

`src-tauri/capabilities/default.json`：

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "主窗口默认权限",
  "windows": ["main"],
  "permissions": ["core:default"]
}
```

`src-tauri/src/main.rs`：

```rust
fn main() {
    life_number_app_lib::run()
}
```

`src-tauri/src/lib.rs`：

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 11: 验证仓库状态**

```bash
git status --short
git ls-files
```

预期：`git status --short` 无输出（工作区干净）；`git ls-files` 里没有 `app.js`、`app.json`、`app.wxss`、`docs/plans/`，也没有 `.superpowers/` 与 `node_modules/`。

- [ ] **Step 12: 验证前端构建**

```bash
npm run build
```

预期：`tsc --noEmit` 无报错，`vite build` 输出 `dist/`。此时还没有测试文件，`npm test` 会以退出码 1 结束并输出 `No test files found`，属正常，Task 2 起加入测试。

- [ ] **Step 13: 验证 Tauri 能启动**

```bash
npm run tauri dev
```

预期：首次运行要编译 Rust，耗时数分钟；编译完成后应用窗口打开，标题「生命数字」，窗口内显示「生命数字」四个字。确认后按 Ctrl+C 停止。

若报错 `failed to open icon`，说明 Step 9 的图标没生成成功，回到 Step 9 重跑。

- [ ] **Step 14: 提交**

```bash
git add -A
git commit -m "feat: Tauri 2 + React + TypeScript 脚手架"
```

---

### Task 2: 生命数字计算与校验

**Files:**
- Create: `src/core/life-number.ts`
- Test: `src/__tests__/life-number.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `calculateLifeNumber(year: number, month: number, day: number): LifeNumberResult`，其中 `LifeNumberResult = { dateString: string; digits: number[]; sum: number; root: number; innate: number; acquired: number; combined: string }`
  - `validateBirthDate(year: number, month: number, day: number, today?: Date): DateValidation`，其中 `DateValidation = { ok: true } | { ok: false; reason: string }`
  - `calculateAge(year: number, month: number, day: number, today?: Date): number`

- [ ] **Step 1: 写失败的测试**

`src/__tests__/life-number.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { calculateLifeNumber, validateBirthDate, calculateAge } from '../core/life-number'

describe('calculateLifeNumber', () => {
  it('1990-05-15 → 先天 6 后天 3 组合 63', () => {
    const r = calculateLifeNumber(1990, 5, 15)
    expect(r.dateString).toBe('19900515')
    expect(r.digits).toEqual([1, 9, 9, 0, 0, 5, 1, 5])
    expect(r.sum).toBe(30)
    expect(r.root).toBe(3)
    expect(r.innate).toBe(6)
    expect(r.acquired).toBe(3)
    expect(r.combined).toBe('63')
  })

  it('2000-01-01 → 组合 44', () => {
    const r = calculateLifeNumber(2000, 1, 1)
    expect(r.sum).toBe(4)
    expect(r.root).toBe(4)
    expect(r.combined).toBe('44')
  })

  it('1980-08-08 → 组合 27', () => {
    const r = calculateLifeNumber(1980, 8, 8)
    expect(r.sum).toBe(34)
    expect(r.root).toBe(7)
    expect(r.combined).toBe('27')
  })

  it('数字和是 8 的倍数时先天数作 8', () => {
    const r = calculateLifeNumber(1999, 9, 29) // 数字和 48
    expect(r.sum).toBe(48)
    expect(r.innate).toBe(8)
  })

  it('归元数是 8 时后天数作 8', () => {
    const r = calculateLifeNumber(1999, 12, 31) // 数字和 35 → 归元 8
    expect(r.sum).toBe(35)
    expect(r.root).toBe(8)
    expect(r.innate).toBe(3)
    expect(r.acquired).toBe(8)
    expect(r.combined).toBe('38')
  })

  it('归元要反复相加到个位', () => {
    const r = calculateLifeNumber(1999, 9, 29) // 48 → 12 → 3
    expect(r.root).toBe(3)
  })
})

describe('validateBirthDate', () => {
  const today = new Date(2026, 11, 4)

  it('合法日期通过', () => {
    expect(validateBirthDate(1990, 5, 15, today)).toEqual({ ok: true })
  })

  it('拒绝不存在的日期', () => {
    const r = validateBirthDate(1990, 2, 30, today)
    expect(r.ok).toBe(false)
  })

  it('拒绝 13 月', () => {
    expect(validateBirthDate(1990, 13, 1, today).ok).toBe(false)
  })

  it('拒绝早于 1900 年', () => {
    expect(validateBirthDate(1899, 12, 31, today).ok).toBe(false)
  })

  it('拒绝未来日期', () => {
    expect(validateBirthDate(2027, 1, 1, today).ok).toBe(false)
  })

  it('今天出生算合法', () => {
    expect(validateBirthDate(2026, 12, 4, today)).toEqual({ ok: true })
  })
})

describe('calculateAge', () => {
  it('已过生日按整年算', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 11, 4))).toBe(36)
  })

  it('生日当天算整年', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 4, 15))).toBe(36)
  })

  it('未过生日减一岁', () => {
    expect(calculateAge(1990, 5, 15, new Date(2026, 4, 14))).toBe(35)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../core/life-number"`。

- [ ] **Step 3: 写实现**

`src/core/life-number.ts`：

```ts
export interface LifeNumberResult {
  /** 8 位日期串，如 "19900515" */
  dateString: string
  /** dateString 的各位数字 */
  digits: number[]
  /** 各位数字之和 */
  sum: number
  /** 归元数：反复相加到个位，1–9 */
  root: number
  /** 先天数：sum % 8，余 0 作 8 */
  innate: number
  /** 后天数：root % 8，余 0 作 8 */
  acquired: number
  /** 组合数：先天数与后天数拼接，如 "63" */
  combined: string
}

export type DateValidation = { ok: true } | { ok: false; reason: string }

function digitalRoot(n: number): number {
  let v = n
  while (v >= 10) {
    v = String(v).split('').reduce((acc, d) => acc + Number(d), 0)
  }
  return v
}

function toEight(n: number): number {
  const r = n % 8
  return r === 0 ? 8 : r
}

export function calculateLifeNumber(year: number, month: number, day: number): LifeNumberResult {
  const dateString =
    String(year).padStart(4, '0') + String(month).padStart(2, '0') + String(day).padStart(2, '0')
  const digits = dateString.split('').map(Number)
  const sum = digits.reduce((acc, d) => acc + d, 0)
  const root = digitalRoot(sum)
  const innate = toEight(sum)
  const acquired = toEight(root)
  return { dateString, digits, sum, root, innate, acquired, combined: `${innate}${acquired}` }
}

export function validateBirthDate(
  year: number,
  month: number,
  day: number,
  today: Date = new Date(),
): DateValidation {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { ok: false, reason: '请输入完整的出生日期' }
  }
  if (year < 1900) return { ok: false, reason: '年份不能早于 1900 年' }
  if (month < 1 || month > 12) return { ok: false, reason: '月份不正确' }
  if (day < 1 || day > 31) return { ok: false, reason: '日期不正确' }

  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return { ok: false, reason: '这一天不存在，请检查日期' }
  }

  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (d.getTime() > t.getTime()) return { ok: false, reason: '出生日期不能晚于今天' }

  return { ok: true }
}

export function calculateAge(
  year: number,
  month: number,
  day: number,
  today: Date = new Date(),
): number {
  let age = today.getFullYear() - year
  const beforeBirthday =
    today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)
  if (beforeBirthday) age -= 1
  return age
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，15 个用例全绿。

- [ ] **Step 5: 提交**

```bash
git add src/core/life-number.ts src/__tests__/life-number.test.ts
git commit -m "feat: 生命数字计算、日期校验与周岁年龄"
```

---

### Task 3: 八卦结构数据

**Files:**
- Create: `src/core/bagua.ts`
- Test: `src/__tests__/bagua.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `type Yao = 'yang' | 'yin'`
  - `interface Gua { number: number; name: string; yao: [Yao, Yao, Yao] }`，`yao` 自下而上
  - `GUA: Record<number, Gua>`（键 1–8）
  - `getGua(n: number): Gua`
  - `hexagramYao(upper: number, lower: number): Yao[]`，返回 6 爻，自下而上：下卦三爻在前，上卦三爻在后

- [ ] **Step 1: 写失败的测试**

`src/__tests__/bagua.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { GUA, getGua, hexagramYao } from '../core/bagua'

describe('GUA', () => {
  it('八卦齐备且数序正确', () => {
    expect(Object.keys(GUA).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => getGua(n).name)).toEqual([
      '乾', '兑', '离', '震', '巽', '坎', '艮', '坤',
    ])
  })

  it('爻象与卦名对应（自下而上）', () => {
    expect(getGua(1).yao).toEqual(['yang', 'yang', 'yang']) // 乾三连
    expect(getGua(2).yao).toEqual(['yang', 'yang', 'yin']) // 兑上缺
    expect(getGua(3).yao).toEqual(['yang', 'yin', 'yang']) // 离中虚
    expect(getGua(4).yao).toEqual(['yang', 'yin', 'yin']) // 震仰盂
    expect(getGua(5).yao).toEqual(['yin', 'yang', 'yang']) // 巽下断
    expect(getGua(6).yao).toEqual(['yin', 'yang', 'yin']) // 坎中满
    expect(getGua(7).yao).toEqual(['yin', 'yin', 'yang']) // 艮覆碗
    expect(getGua(8).yao).toEqual(['yin', 'yin', 'yin']) // 坤六断
  })

  it('越界取卦抛错', () => {
    expect(() => getGua(0)).toThrow()
    expect(() => getGua(9)).toThrow()
  })
})

describe('hexagramYao', () => {
  it('下卦在下、上卦在上', () => {
    // 上离(3) 下坎(6) = 火水未济：自下而上 阴阳阴阳阴阳
    expect(hexagramYao(3, 6)).toEqual(['yin', 'yang', 'yin', 'yang', 'yin', 'yang'])
  })

  it('八纯卦上下相同', () => {
    expect(hexagramYao(1, 1)).toEqual(['yang', 'yang', 'yang', 'yang', 'yang', 'yang'])
    expect(hexagramYao(8, 8)).toEqual(['yin', 'yin', 'yin', 'yin', 'yin', 'yin'])
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../core/bagua"`。

- [ ] **Step 3: 写实现**

`src/core/bagua.ts`：

```ts
export type Yao = 'yang' | 'yin'

export interface Gua {
  /** 先天八卦数序 1–8 */
  number: number
  /** 卦名 */
  name: string
  /** 三爻，自下而上 */
  yao: [Yao, Yao, Yao]
}

/** 先天八卦数序：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八 */
export const GUA: Record<number, Gua> = {
  1: { number: 1, name: '乾', yao: ['yang', 'yang', 'yang'] },
  2: { number: 2, name: '兑', yao: ['yang', 'yang', 'yin'] },
  3: { number: 3, name: '离', yao: ['yang', 'yin', 'yang'] },
  4: { number: 4, name: '震', yao: ['yang', 'yin', 'yin'] },
  5: { number: 5, name: '巽', yao: ['yin', 'yang', 'yang'] },
  6: { number: 6, name: '坎', yao: ['yin', 'yang', 'yin'] },
  7: { number: 7, name: '艮', yao: ['yin', 'yin', 'yang'] },
  8: { number: 8, name: '坤', yao: ['yin', 'yin', 'yin'] },
}

export function getGua(n: number): Gua {
  const gua = GUA[n]
  if (!gua) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return gua
}

/**
 * 组合卦的六爻，自下而上：下卦三爻在前，上卦三爻在后。
 * 约定：先天数作下卦，后天数作上卦。
 */
export function hexagramYao(upper: number, lower: number): Yao[] {
  return [...getGua(lower).yao, ...getGua(upper).yao]
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，bagua 的 5 个用例全绿，前面的 life-number 用例保持通过。

- [ ] **Step 5: 提交**

```bash
git add src/core/bagua.ts src/__tests__/bagua.test.ts
git commit -m "feat: 八卦结构数据与六爻组合"
```

---

### Task 4: 说卦传取象数据

**Files:**
- Create: `src/core/xiang.ts`
- Test: `src/__tests__/xiang.test.ts`

**Interfaces:**
- Consumes: `Gua` 的数字键（1–8），不依赖 `bagua.ts` 的其他导出
- Produces:
  - `type Source = '说卦传' | '汉代象数' | '邵雍先天'`
  - `interface XiangField { value: string; source: Source }`
  - `interface GuaXiang { virtue: XiangField; element: XiangField; directionLater: XiangField; directionEarlier: XiangField; family: XiangField; body: XiangField; animal: XiangField; plant: XiangField; season: XiangField; color: XiangField | null; quotes: string[] }`
  - `XIANG: Record<number, GuaXiang>`
  - `getXiang(n: number): GuaXiang`

- [ ] **Step 1: 写失败的测试**

`src/__tests__/xiang.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { XIANG, getXiang } from '../core/xiang'

const SOURCES = ['说卦传', '汉代象数', '邵雍先天']

describe('XIANG', () => {
  it('八卦取象齐备', () => {
    expect(Object.keys(XIANG).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('每卦九个维度非空且带合法出处', () => {
    for (let n = 1; n <= 8; n++) {
      const x = getXiang(n)
      for (const key of [
        'virtue', 'element', 'directionLater', 'directionEarlier',
        'family', 'body', 'animal', 'plant', 'season',
      ] as const) {
        expect(x[key].value.length, `${n} 的 ${key} 为空`).toBeGreaterThan(0)
        expect(SOURCES, `${n} 的 ${key} 出处非法`).toContain(x[key].source)
      }
      expect(x.quotes.length, `${n} 缺少原文引述`).toBeGreaterThan(0)
    }
  })

  it('五行出自汉代象数，不是说卦传', () => {
    for (let n = 1; n <= 8; n++) {
      expect(getXiang(n).element.source).toBe('汉代象数')
    }
  })

  it('卦德、家庭、身体出自说卦传', () => {
    for (let n = 1; n <= 8; n++) {
      const x = getXiang(n)
      expect(x.virtue.source).toBe('说卦传')
      expect(x.family.source).toBe('说卦传')
      expect(x.body.source).toBe('说卦传')
    }
  })

  it('抽查关键取象', () => {
    expect(getXiang(6).element.value).toBe('水')
    expect(getXiang(6).directionLater.value).toBe('正北')
    expect(getXiang(6).family.value).toBe('中男')
    expect(getXiang(6).body.value).toBe('耳')
    expect(getXiang(6).animal.value).toBe('豕')

    expect(getXiang(3).element.value).toBe('火')
    expect(getXiang(3).directionLater.value).toBe('正南')
    expect(getXiang(3).family.value).toBe('中女')
    expect(getXiang(3).body.value).toBe('目')

    expect(getXiang(1).family.value).toBe('父')
    expect(getXiang(8).family.value).toBe('母')
  })

  it('无色的卦 color 为 null', () => {
    expect(getXiang(2).color).toBeNull()
    expect(getXiang(1).color?.value).toBe('大赤')
  })

  it('越界取象抛错', () => {
    expect(() => getXiang(0)).toThrow()
    expect(() => getXiang(9)).toThrow()
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../core/xiang"`。

- [ ] **Step 3: 写实现**

`src/core/xiang.ts`：

```ts
export type Source = '说卦传' | '汉代象数' | '邵雍先天'

export interface XiangField {
  value: string
  source: Source
}

export interface GuaXiang {
  /** 卦德 */
  virtue: XiangField
  /** 五行 */
  element: XiangField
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

const s = (value: string): XiangField => ({ value, source: '说卦传' })
const h = (value: string): XiangField => ({ value, source: '汉代象数' })
/** 先天方位出自北宋邵雍先天图，非伏羲所定 */
const f = (value: string): XiangField => ({ value, source: '邵雍先天' })

export const XIANG: Record<number, GuaXiang> = Object.freeze({
  1: {
    virtue: s('健'),
    element: h('金'),
    directionLater: s('西北'),
    directionEarlier: f('南'),
    family: s('父'),
    body: s('首'),
    animal: s('马'),
    plant: s('木果'),
    // 节气配属出自汉代卦气说，非《说卦传》原文
    season: h('立冬'),
    color: s('大赤'),
    quotes: [
      '乾，健也。',
      '乾为天、为圜、为君、为父、为玉、为金、为寒、为冰、为大赤、为良马、为老马、为瘠马、为驳马、为木果。',
      '乾为首。',
      '乾为马。',
      '乾天也，故称乎父。',
    ],
  },
  2: {
    // 原文作「兑，说也」，说通悦，取通行用字
    virtue: s('悦'),
    element: h('金'),
    // 原文第五章未言兑之方位，「正西」出自孔颖达疏
    directionLater: s('正西'),
    directionEarlier: f('东南'),
    family: s('少女'),
    body: s('口'),
    animal: s('羊'),
    plant: s('泽、巫、口舌'),
    season: h('秋分'),
    color: null,
    quotes: [
      '兑，说也。',
      '兑为泽、为少女、为巫、为口舌、为毁折、为附决。其于地也，为刚卤。为妾、为羊。',
      '兑为口。',
      '兑为羊。',
      '兑三索而得女，故谓之少女。',
    ],
  },
  3: {
    virtue: s('丽'),
    element: h('火'),
    directionLater: s('正南'),
    directionEarlier: f('正东'),
    family: s('中女'),
    body: s('目'),
    animal: s('雉、鳖、蟹、龟'),
    plant: s('科上槁'),
    season: h('夏至'),
    color: null,
    quotes: [
      '离，丽也。',
      '离为火、为日、为电、为中女、为甲胄、为戈兵。其于人也，为大腹，为乾卦。为鳖、为蟹、为蠃、为蚌、为龟。其于木也，为科上槁。',
      '离为目。',
      '离为雉。',
      '离再索而得女，故谓之中女。',
    ],
  },
  4: {
    virtue: s('动'),
    element: h('木'),
    directionLater: s('正东'),
    directionEarlier: f('东北'),
    family: s('长男'),
    body: s('足'),
    animal: s('龙'),
    plant: s('苍筤竹、萑苇'),
    season: h('春分'),
    color: s('玄黄'),
    quotes: [
      '震，动也。',
      '震为雷、为龙、为玄黄、为敷、为大涂、为长子、为决躁、为苍筤竹、为萑苇。',
      '震为足。',
      '震为龙。',
      '震一索而得男，故谓之长男。',
    ],
  },
  5: {
    virtue: s('入'),
    element: h('木'),
    directionLater: s('东南'),
    directionEarlier: f('西南'),
    family: s('长女'),
    body: s('股'),
    animal: s('鸡'),
    plant: s('木'),
    season: h('立夏'),
    color: s('白'),
    quotes: [
      '巽，入也。',
      '巽为木、为风、为长女、为绳直、为工、为白、为长、为高、为进退、为不果、为臭。',
      '巽为股。',
      '巽为鸡。',
      '巽一索而得女，故谓之长女。',
    ],
  },
  6: {
    virtue: s('陷'),
    element: h('水'),
    directionLater: s('正北'),
    directionEarlier: f('正西'),
    family: s('中男'),
    body: s('耳'),
    animal: s('豕'),
    plant: s('沟渎、弓轮'),
    season: h('冬至'),
    color: s('赤'),
    quotes: [
      '坎，陷也。',
      '坎为水、为沟渎、为隐伏、为矫輮、为弓轮。其于人也，为加忧、为心病、为耳痛、为血卦、为赤。',
      '坎为耳。',
      '坎为豕。',
      '坎再索而得男，故谓之中男。',
    ],
  },
  7: {
    virtue: s('止'),
    element: h('土'),
    directionLater: s('东北'),
    directionEarlier: f('西北'),
    family: s('少男'),
    body: s('手'),
    animal: s('狗、鼠'),
    // 「果蓏」据《周易正义》本；ctext 系本作「果苽」
    plant: s('果蓏、坚多节之木'),
    season: h('立春'),
    color: null,
    quotes: [
      '艮，止也。',
      '艮为山、为径路、为小石、为门阙、为果蓏、为阍寺、为指、为狗、为鼠、为黔喙之属。其于木也，为坚多节。',
      '艮为手。',
      '艮为狗。',
      '艮三索而得男，故谓之少男。',
    ],
  },
  8: {
    virtue: s('顺'),
    element: h('土'),
    // 原文第五章未言坤之方位，郑玄注「坤不言方者」，据后天卦位框架补全
    directionLater: s('西南'),
    directionEarlier: f('正北'),
    family: s('母'),
    body: s('腹'),
    animal: s('牛'),
    plant: s('布、釜、大舆'),
    season: h('立秋'),
    color: s('黑'),
    quotes: [
      '坤，顺也。',
      '坤为地、为母、为布、为釜、为吝啬、为均、为子母牛、为大舆、为文、为众、为柄、其于地也为黑。',
      '坤为腹。',
      '坤为牛。',
      '坤地也，故称乎母。',
    ],
  },
})

export function getXiang(n: number): GuaXiang {
  const x = XIANG[n]
  if (!x) throw new Error(`卦数必须在 1–8 之间，收到 ${n}`)
  return x
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，全部用例通过。

- [ ] **Step 5: 提交**

```bash
git add src/core/xiang.ts src/__tests__/xiang.test.ts
git commit -m "feat: 说卦传八卦取象数据（带出处标注）"
```

---

### Task 5: 五行生克与体用

**Files:**
- Create: `src/core/wuxing.ts`
- Test: `src/__tests__/wuxing.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `type Wuxing = '木' | '火' | '土' | '金' | '水'`
  - `type Relation = '比和' | '体生用' | '用生体' | '体克用' | '用克体'`
  - `interface WuxingRelation { relation: Relation; wuxingText: string; meaning: string }`
  - `generates(a: Wuxing, b: Wuxing): boolean`（a 生 b）
  - `controls(a: Wuxing, b: Wuxing): boolean`（a 克 b）
  - `relationOf(ti: Wuxing, yong: Wuxing): WuxingRelation`（ti 为先天／体，yong 为后天／用）

- [ ] **Step 1: 写失败的测试**

`src/__tests__/wuxing.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { generates, controls, relationOf, type Wuxing } from '../core/wuxing'

const ALL: Wuxing[] = ['木', '火', '土', '金', '水']

describe('生克规则', () => {
  it('相生链正确', () => {
    expect(generates('木', '火')).toBe(true)
    expect(generates('火', '土')).toBe(true)
    expect(generates('土', '金')).toBe(true)
    expect(generates('金', '水')).toBe(true)
    expect(generates('水', '木')).toBe(true)
    expect(generates('火', '木')).toBe(false)
  })

  it('相克链正确', () => {
    expect(controls('木', '土')).toBe(true)
    expect(controls('土', '水')).toBe(true)
    expect(controls('水', '火')).toBe(true)
    expect(controls('火', '金')).toBe(true)
    expect(controls('金', '木')).toBe(true)
    expect(controls('水', '土')).toBe(false)
  })

  it('任何五行不自生不自克', () => {
    for (const w of ALL) {
      expect(generates(w, w)).toBe(false)
      expect(controls(w, w)).toBe(false)
    }
  })

  it('任意两行之间生与克互斥', () => {
    for (const a of ALL) for (const b of ALL) {
      expect(generates(a, b) && controls(a, b)).toBe(false)
    }
  })
})

describe('relationOf', () => {
  it('同五行是比和', () => {
    const r = relationOf('水', '水')
    expect(r.relation).toBe('比和')
    expect(r.wuxingText).toBe('水同气')
  })

  it('先天生后天是体生用', () => {
    const r = relationOf('木', '火')
    expect(r.relation).toBe('体生用')
    expect(r.wuxingText).toBe('木生火')
  })

  it('后天生先天是用生体', () => {
    const r = relationOf('木', '水')
    expect(r.relation).toBe('用生体')
    expect(r.wuxingText).toBe('木得水生')
  })

  it('先天克后天是体克用', () => {
    const r = relationOf('水', '火')
    expect(r.relation).toBe('体克用')
    expect(r.wuxingText).toBe('水克火')
  })

  it('后天克先天是用克体', () => {
    const r = relationOf('火', '水')
    expect(r.relation).toBe('用克体')
    expect(r.wuxingText).toBe('火受水克')
  })

  it('关系区文案一律以体（先天）在前', () => {
    // 25 个组合的文案首个字都必须是体（先天）的五行
    for (const ti of ALL) for (const yong of ALL) {
      expect(relationOf(ti, yong).wuxingText.startsWith(ti)).toBe(true)
    }
  })

  it('八八六十四组合恰好落在五类关系里', () => {
    const seen = new Set<string>()
    for (const a of ALL) for (const b of ALL) seen.add(relationOf(a, b).relation)
    expect([...seen].sort()).toEqual(['体克用', '体生用', '比和', '用克体', '用生体'].sort())
  })

  it('每类关系都有释义', () => {
    for (const a of ALL) for (const b of ALL) {
      expect(relationOf(a, b).meaning.length).toBeGreaterThan(0)
    }
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../core/wuxing"`。

- [ ] **Step 3: 写实现**

`src/core/wuxing.ts`：

```ts
export type Wuxing = '木' | '火' | '土' | '金' | '水'

export type Relation = '比和' | '体生用' | '用生体' | '体克用' | '用克体'

export interface WuxingRelation {
  relation: Relation
  /** 关系区文案，一律以体（先天）在前，如「水克火」「火受水克」 */
  wuxingText: string
  /** 体用层面的含义 */
  meaning: string
}

const SHENG: Record<Wuxing, Wuxing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }
const KE: Record<Wuxing, Wuxing> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }

/** a 生 b */
export function generates(a: Wuxing, b: Wuxing): boolean {
  return SHENG[a] === b
}

/** a 克 b */
export function controls(a: Wuxing, b: Wuxing): boolean {
  return KE[a] === b
}

const MEANING: Record<Relation, string> = {
  比和: '内外一致，本性与后天同向',
  体生用: '本性滋养后天，付出型',
  用生体: '环境滋养本性，得助',
  体克用: '本性主导后天',
  用克体: '后天环境形成压力',
}

/**
 * ti 为先天卦五行（体），yong 为后天卦五行（用）。
 *
 * wuxingText 是用户可见的关系区文案，一律以体（先天）在前，
 * 与报告页「先天在左、后天在右」的版式读向一致。
 */
export function relationOf(ti: Wuxing, yong: Wuxing): WuxingRelation {
  let relation: Relation
  let wuxingText: string

  if (ti === yong) {
    relation = '比和'
    wuxingText = `${ti}同气`
  } else if (generates(ti, yong)) {
    relation = '体生用'
    wuxingText = `${ti}生${yong}`
  } else if (generates(yong, ti)) {
    relation = '用生体'
    wuxingText = `${ti}得${yong}生`
  } else if (controls(ti, yong)) {
    relation = '体克用'
    wuxingText = `${ti}克${yong}`
  } else {
    relation = '用克体'
    wuxingText = `${ti}受${yong}克`
  }

  return { relation, wuxingText, meaning: MEANING[relation] }
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，全部用例通过。

- [ ] **Step 5: 提交**

```bash
git add src/core/wuxing.ts src/__tests__/wuxing.test.ts
git commit -m "feat: 五行生克与体用关系"
```

---

### Task 6: 六十四卦数据

**Files:**
- Create: `src/core/hexagrams.ts`
- Test: `src/__tests__/hexagrams.test.ts`

**Interfaces:**
- Consumes: 无（自包含数据）
- Produces:
  - `interface Hexagram { key: string; name: string; upper: number; lower: number; judgment: string; image: string; modern: string }`
  - `HEXAGRAMS: Record<string, Hexagram>`，键为 `` `${上卦数}${下卦数}` ``，例如 `'36'` 是上离下坎的火水未济
  - `getHexagram(upper: number, lower: number): Hexagram`
  - `getHexagramByCombined(combined: string): Hexagram`——组合数是「先天数 + 后天数」，先天作下卦、后天作上卦，所以要把组合数拆成 `upper = 第二位`、`lower = 第一位`

- [ ] **Step 1: 写失败的测试**

`src/__tests__/hexagrams.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { HEXAGRAMS, getHexagram, getHexagramByCombined } from '../core/hexagrams'

const MATRIX: Record<number, string[]> = {
  1: ['乾为天', '天泽履', '天火同人', '天雷无妄', '天风姤', '天水讼', '天山遁', '天地否'],
  2: ['泽天夬', '兑为泽', '泽火革', '泽雷随', '泽风大过', '泽水困', '泽山咸', '泽地萃'],
  3: ['火天大有', '火泽睽', '离为火', '火雷噬嗑', '火风鼎', '火水未济', '火山旅', '火地晋'],
  4: ['雷天大壮', '雷泽归妹', '雷火丰', '震为雷', '雷风恒', '雷水解', '雷山小过', '雷地豫'],
  5: ['风天小畜', '风泽中孚', '风火家人', '风雷益', '巽为风', '风水涣', '风山渐', '风地观'],
  6: ['水天需', '水泽节', '水火既济', '水雷屯', '水风井', '坎为水', '水山蹇', '水地比'],
  7: ['山天大畜', '山泽损', '山火贲', '山雷颐', '山风蛊', '山水蒙', '艮为山', '山地剥'],
  8: ['地天泰', '地泽临', '地火明夷', '地雷复', '地风升', '地水师', '地山谦', '坤为地'],
}

describe('HEXAGRAMS', () => {
  it('共 64 卦，无重复键', () => {
    expect(Object.keys(HEXAGRAMS)).toHaveLength(64)
  })

  it('卦名与八八矩阵逐一相符', () => {
    for (let upper = 1; upper <= 8; upper++) {
      for (let lower = 1; lower <= 8; lower++) {
        const h = getHexagram(upper, lower)
        expect(h.name, `上${upper}下${lower}`).toBe(MATRIX[upper][lower - 1])
        expect(h.upper).toBe(upper)
        expect(h.lower).toBe(lower)
        expect(h.key).toBe(`${upper}${lower}`)
      }
    }
  })

  it('每卦卦辞、大象传、现代意象齐全', () => {
    for (const h of Object.values(HEXAGRAMS)) {
      expect(h.judgment.length, `${h.name} 缺卦辞`).toBeGreaterThan(0)
      expect(h.image.length, `${h.name} 缺大象传`).toBeGreaterThan(0)
      expect(h.modern.length, `${h.name} 缺现代意象`).toBeGreaterThan(0)
    }
  })

  it('卦名唯一', () => {
    const names = Object.values(HEXAGRAMS).map((h) => h.name)
    expect(new Set(names).size).toBe(64)
  })

  it('越界取卦抛错', () => {
    expect(() => getHexagram(0, 1)).toThrow()
    expect(() => getHexagram(1, 9)).toThrow()
  })
})

describe('getHexagramByCombined', () => {
  it('组合数 63 → 先天 6 作下卦、后天 3 作上卦 → 火水未济', () => {
    const h = getHexagramByCombined('63')
    expect(h.name).toBe('火水未济')
    expect(h.lower).toBe(6)
    expect(h.upper).toBe(3)
  })

  it('组合数 54 → 先天 5 下、后天 4 上 → 雷风恒', () => {
    expect(getHexagramByCombined('54').name).toBe('雷风恒')
  })

  it('组合数 18 → 天地否，81 → 地天泰', () => {
    expect(getHexagramByCombined('18').name).toBe('天地否')
    expect(getHexagramByCombined('81').name).toBe('地天泰')
  })

  it('非法组合数抛错', () => {
    expect(() => getHexagramByCombined('9')).toThrow()
    expect(() => getHexagramByCombined('63x')).toThrow()
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../core/hexagrams"`。

- [ ] **Step 3: 写实现**

`src/core/hexagrams.ts`：

```ts
export interface Hexagram {
  /** `${上卦数}${下卦数}`，如 '36' = 上离下坎 */
  key: string
  name: string
  upper: number
  lower: number
  /** 卦辞 */
  judgment: string
  /** 大象传 */
  image: string
  /** 现代意象 */
  modern: string
}

type Entry = [name: string, judgment: string, image: string, modern: string]

const DATA: Record<string, Entry> = {
  '11': ['乾为天', '元，亨，利，贞。', '天行健，君子以自强不息。', '刚健自持，开创力强；盛极须防亢越。'],
  '12': ['天泽履', '履虎尾，不咥人，亨。', '上天下泽，履；君子以辨上下，定民志。', '伴险而行，步步谨慎则吉。'],
  '13': ['天火同人', '同人于野，亨。利涉大川，利君子贞。', '天与火，同人；君子以类族辨物。', '与人同心，志同道合则亨。'],
  '14': ['天雷无妄', '元，亨，利，贞。其匪正有眚，不利有攸往。', '天下雷行，物与无妄；先王以茂对时育万物。', '顺其自然，不可妄为。'],
  '15': ['天风姤', '女壮，勿用取女。', '天下有风，姤；后以施命诰四方。', '不期而遇，机会与诱惑并存。'],
  '16': ['天水讼', '有孚，窒惕，中吉，终凶。利见大人，不利涉大川。', '天与水违行，讼；君子以作事谋始。', '争则两伤，宜谋始而止争。'],
  '17': ['天山遁', '遁，亨，小利贞。', '天下有山，遁；君子以远小人，不恶而严。', '知退方能保全，遁非怯弱。'],
  '18': ['天地否', '否之匪人，不利君子贞，大往小来。', '天地不交，否；君子以俭德辟难，不可荣以禄。', '上下不通，宜守不宜进。'],
  '21': ['泽天夬', '扬于王庭，孚号，有厉，告自邑，不利即戎，利有攸往。', '泽上于天，夬；君子以施禄及下，居德则忌。', '当断则断，但不可恃勇。'],
  '22': ['兑为泽', '兑，亨，利贞。', '丽泽，兑；君子以朋友讲习。', '悦以利人，言语得中则吉。'],
  '23': ['泽火革', '巳日乃孚，元亨利贞，悔亡。', '泽中有火，革；君子以治历明时。', '顺时变革，去旧方能更新。'],
  '24': ['泽雷随', '元亨利贞，无咎。', '泽中有雷，随；君子以向晦入宴息。', '随时而动，跟对方向比快慢重要。'],
  '25': ['泽风大过', '栋桡，利有攸往，亨。', '泽灭木，大过；君子以独立不惧，遁世无闷。', '负荷过重，宜减负而非硬撑。'],
  '26': ['泽水困', '困，亨，贞，大人吉，无咎，有言不信。', '泽无水，困；君子以致命遂志。', '困中守志，言语无用则以行证之。'],
  '27': ['泽山咸', '咸，亨，利贞，取女吉。', '山上有泽，咸；君子以虚受人。', '虚怀相感，心先动而后应。'],
  '28': ['泽地萃', '亨。王假有庙，利见大人，亨，利贞。用大牲吉，利有攸往。', '泽上于地，萃；君子以除戎器，戒不虞。', '聚众成事，需有共同中心。'],
  '31': ['火天大有', '元亨。', '火在天上，大有；君子以遏恶扬善，顺天休命。', '丰盛所有，善用则众归之。'],
  '32': ['火泽睽', '小事吉。', '上火下泽，睽；君子以同而异。', '求同存异，小事可成。'],
  '33': ['离为火', '利贞，亨。畜牝牛，吉。', '明两作，离；大人以继明照于四方。', '光明附丽，明而有依则久。'],
  '34': ['火雷噬嗑', '噬嗑，亨。利用狱。', '雷电噬嗑；先王以明罚敕法。', '有梗必咬合，除障方能通。'],
  '35': ['火风鼎', '元吉，亨。', '木上有火，鼎；君子以正位凝命。', '革故鼎新，立稳则能成事。'],
  '36': ['火水未济', '未济，亨，小狐汔济，濡其尾，无攸利。', '火在水上，未济；君子以慎辨物居方。', '尚未完成，不是做不成。'],
  '37': ['火山旅', '小亨，旅贞吉。', '山上有火，旅；君子以明慎用刑而不留狱。', '旅中守正，柔顺则安。'],
  '38': ['火地晋', '康侯用锡马蕃庶，昼日三接。', '明出地上，晋；君子以自昭明德。', '旭日初升，稳步上行。'],
  '41': ['雷天大壮', '利贞。', '雷在天上，大壮；君子以非礼弗履。', '气势正盛，勿以力凌人。'],
  '42': ['雷泽归妹', '征凶，无攸利。', '泽上有雷，归妹；君子以永终知敝。', '悦动易失分寸，守礼则免悔。'],
  '43': ['雷火丰', '丰，亨，王假之，勿忧，宜日中。', '雷电皆至，丰；君子以折狱致刑。', '丰盛易满，宜照下不照上。'],
  '44': ['震为雷', '震，亨。震来虩虩，笑言哑哑。震惊百里，不丧匕鬯。', '洊雷，震；君子以恐惧修省。', '惊而后省，动中守定。'],
  '45': ['雷风恒', '亨，无咎，利贞，利有攸往。', '雷风，恒；君子以立不易方。', '恒久在于守道，不在不变。'],
  '46': ['雷水解', '利西南，无所往，其来复吉。有攸往，夙吉。', '雷雨作，解；君子以赦过宥罪。', '雷雨解困，赦过则人心宽。'],
  '47': ['雷山小过', '亨，利贞，可小事，不可大事。飞鸟遗之音，不宜上，宜下，大吉。', '山上有雷，小过；君子以行过乎恭，丧过乎哀，用过乎俭。', '宜小不宜大，宜下不宜上。'],
  '48': ['雷地豫', '利建侯行师。', '雷出地奋，豫；先王以作乐崇德，殷荐之上帝，以配祖考。', '顺动预备，有备则不慌。'],
  '51': ['风天小畜', '亨。密云不雨，自我西郊。', '风行天上，小畜；君子以懿文德。', '力量尚小，蓄积待时。'],
  '52': ['风泽中孚', '豚鱼吉，利涉大川，利贞。', '泽上有风，中孚；君子以议狱缓死。', '至诚及豚鱼，涉险无咎。'],
  '53': ['风火家人', '利女贞。', '风自火出，家人；君子以言有物而行有恒。', '言行有物有恒，家道自正。'],
  '54': ['风雷益', '利有攸往，利涉大川。', '风雷，益；君子以见善则迁，有过则改。', '见善则迁，有过则改。'],
  '55': ['巽为风', '小亨，利有攸往，利见大人。', '随风，巽；君子以申命行事。', '随风而入，顺势申命。'],
  '56': ['风水涣', '亨。王假有庙，利涉大川，利贞。', '风行水上，涣；先王以享于帝立庙。', '涣散之际，立中心以聚之。'],
  '57': ['风山渐', '女归吉，利贞。', '山上有木，渐；君子以居贤德善俗。', '渐进有序，不求速成。'],
  '58': ['风地观', '盥而不荐，有孚颙若。', '风行地上，观；先王以省方观民设教。', '观人观己，先自省而后教人。'],
  '61': ['水天需', '有孚，光亨，贞吉。利涉大川。', '云上于天，需；君子以饮食宴乐。', '待时而动，饮食宴乐以养。'],
  '62': ['水泽节', '节，亨。苦节不可贞。', '泽上有水，节；君子以制数度，议德行。', '节制有度，苦节不可持久。'],
  '63': ['水火既济', '既济，亨，小利贞，初吉终乱。', '水在火上，既济；君子以思患而豫防之。', '事已成，尤须防初吉终乱。'],
  '64': ['水雷屯', '元亨利贞，勿用有攸往，利建侯。', '云雷，屯；君子以经纶。', '草创艰难，宜建基立助。'],
  '65': ['水风井', '改邑不改井，无丧无得，往来井井。汔至，亦未繘井，羸其瓶，凶。', '木上有水，井；君子以劳民劝相。', '井不改邑，淘洗修浚则水清。'],
  '66': ['坎为水', '习坎，有孚，维心亨，行有尚。', '水洊至，习坎；君子以常德行，习教事。', '重险当前，以诚心与习练渡之。'],
  '67': ['水山蹇', '利西南，不利东北；利见大人，贞吉。', '山上有水，蹇；君子以反身修德。', '行路见阻，反身修德以待。'],
  '68': ['水地比', '比，吉。原筮元永贞，无咎。不宁方来，后夫凶。', '地上有水，比；先王以建万国，亲诸侯。', '亲附相依，择善而比。'],
  '71': ['山天大畜', '利贞，不家食吉，利涉大川。', '天在山中，大畜；君子以多识前言往行，以畜其德。', '厚积薄发，畜德以成其大。'],
  '72': ['山泽损', '有孚，元吉，无咎，可贞，利有攸往。曷之用？二簋可用享。', '山下有泽，损；君子以惩忿窒欲。', '损己益人，先惩忿窒欲。'],
  '73': ['山火贲', '贲，亨。小利有攸往。', '山下有火，贲；君子以明庶政，无敢折狱。', '文饰之美，质为本而文为末。'],
  '74': ['山雷颐', '贞吉。观颐，自求口实。', '山下有雷，颐；君子以慎言语，节饮食。', '慎言语，节饮食，养正则吉。'],
  '75': ['山风蛊', '元亨，利涉大川。先甲三日，后甲三日。', '山下有风，蛊；君子以振民育德。', '积弊待整，振民育德以新之。'],
  '76': ['山水蒙', '蒙，亨。匪我求童蒙，童蒙求我。初筮告，再三渎，渎则不告。利贞。', '山下出泉，蒙；君子以果行育德。', '蒙昧待启，果行育德。'],
  '77': ['艮为山', '艮其背，不获其身，行其庭，不见其人，无咎。', '兼山，艮；君子以思不出其位。', '知止有定，思不出位。'],
  '78': ['山地剥', '不利有攸往。', '山附于地，剥；上以厚下安宅。', '剥落之期，厚下安宅以守。'],
  '81': ['地天泰', '小往大来，吉亨。', '天地交，泰；后以财成天地之道，辅相万物之宜，以左右民。', '上下交而万物通，宜把握通泰之时。'],
  '82': ['地泽临', '元亨利贞。至于八月有凶。', '泽上有地，临；君子以教思无穷，容保民无疆。', '临事以教，容保而无疆。'],
  '83': ['地火明夷', '利艰贞。', '明入地中，明夷；君子以莅众，用晦而明。', '光明受挫，宜内明外晦以待时。'],
  '84': ['地雷复', '亨。出入无疾，朋来无咎。反复其道，七日来复，利有攸往。', '雷在地中，复；先王以至日闭关，商旅不行，后不省方。', '一阳来复，转机初现。'],
  '85': ['地风升', '元亨，用见大人，勿恤，南征吉。', '地中生木，升；君子以顺德，积小以高大。', '积小以高大，渐进上升。'],
  '86': ['地水师', '贞，丈人吉，无咎。', '地中有水，师；君子以容民畜众。', '行师有律，容民畜众。'],
  '87': ['地山谦', '亨，君子有终。', '地中有山，谦；君子以裒多益寡，称物平施。', '谦尊而光，裒多益寡。'],
  '88': ['坤为地', '元亨，利牝马之贞。君子有攸往，先迷后得主，利。西南得朋，东北丧朋。安贞吉。', '地势坤，君子以厚德载物。', '厚德载物，顺承而有成。'],
}

export const HEXAGRAMS: Record<string, Hexagram> = Object.fromEntries(
  Object.entries(DATA).map(([key, [name, judgment, image, modern]]) => [
    key,
    {
      key,
      name,
      upper: Number(key[0]),
      lower: Number(key[1]),
      judgment,
      image,
      modern,
    },
  ]),
)

export function getHexagram(upper: number, lower: number): Hexagram {
  const h = HEXAGRAMS[`${upper}${lower}`]
  if (!h) throw new Error(`卦数必须在 1–8 之间，收到上卦 ${upper}、下卦 ${lower}`)
  return h
}

/**
 * 组合数是「先天数 + 后天数」。先天作下卦，后天作上卦，
 * 所以组合数第一位是下卦、第二位是上卦。
 */
export function getHexagramByCombined(combined: string): Hexagram {
  if (!/^[1-8]{2}$/.test(combined)) {
    throw new Error(`组合数必须是两位 1–8 的数字，收到 ${combined}`)
  }
  return getHexagram(Number(combined[1]), Number(combined[0]))
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，hexagrams 用例全绿。

- [ ] **Step 5: 核校卦辞与大象传原文**

上面 64 条卦辞与大象传是草稿数据，交付前必须对照权威文本核校，不允许凭记忆定稿。

**核校底本已由控制器抓取到本地**（Wikisource 的《周易》维基文库版，逐卦一页 + `/大象` 全篇大象传）：

- `/tmp/ws2/` 目录下有控制器抓取的原始 JSON（含全部 64 卦经文与大象传）
- 控制器已把抓到的原文整理到 `/tmp/ws_text/`，每卦一个文件，另有 `daxiang.txt` 为全部大象传

核校步骤：

1. 读 `/tmp/ws_text/` 下各卦文件与 `daxiang.txt`，取出该卦的卦辞（`judgment`）与大象传（`image`）原文
2. 逐卦核对 `judgment`（卦辞）与 `image`（大象传）两栏：
   - **字符以底本为准**（简体转写后逐字比对）
   - **标点以通行本为准**——底本标点存在转写问题（如剥卦底本作「不利。有攸往。」，把一句拆成两句；既济底本作「亨小。利贞。」），通行本标点更可靠。这是有意的规则选择，核校记录须写明理由
3. 注意底本「卦名是否属于正文」的两种格式：`'''卦名'''：`（有冒号，卦名是标签，正文不含卦名）与 `'''卦名'''正文`（无冒号，卦名是句子成分，须保留）。履、同人、否三卦属后者
4. 若本地底本缺失某个卦，用 Wikisource API 补取：

```bash
curl -s -A "Mozilla/5.0" "https://zh.wikisource.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&titles=$(python3 -c "import urllib.parse;print(urllib.parse.quote('周易/未濟'))")&format=json&formatversion=2"
```

5. 把核对结果记入 `docs/notes/hexagram-verification.md`，格式如下：

```markdown
# 六十四卦原文核校记录

- 核校日期：YYYY-MM-DD
- 依据文本：Wikisource《周易》https://zh.wikisource.org/wiki/周易 （经文逐卦页 + /大象 全篇）

## 修正项

| 卦 | 字段 | 原值 | 改为 | 依据 |
|---|---|---|---|---|
| （无修正则写「无」） | | | | |
```

- [ ] **Step 6: 提交**

```bash
git add src/core/hexagrams.ts src/__tests__/hexagrams.test.ts docs/notes/hexagram-verification.md
git commit -m "feat: 六十四卦数据（卦名、卦辞、大象传、现代意象）"
```

---

### Task 7: 主题系统与卦象组件

**Files:**
- Create: `src/ui/theme/themes.ts`
- Create: `src/ui/theme/theme.css`
- Create: `src/ui/components/hexagram-lines.ts`
- Create: `src/ui/components/Hexagram.tsx`
- Test: `src/__tests__/hexagram-lines.test.ts`
- Modify: `src/main.tsx`（引入 theme.css）

**Interfaces:**
- Consumes: `Yao`、`getGua`、`hexagramYao`（来自 `src/core/bagua.ts`）
- Produces:
  - `type ThemeId = 'xuanzhi' | 'xuanjin' | 'qingci'`
  - `interface ThemeMeta { id: ThemeId; name: string; description: string }`
  - `THEMES: ThemeMeta[]`、`DEFAULT_THEME: ThemeId`
  - `interface LineSpec { x: number; y: number; width: number; height: number }`
  - `trigramGeometry(yao: Yao[], opts: { width: number; lineHeight: number; gap: number }): { width: number; height: number; lines: LineSpec[] }`——`lines` 自下而上
  - `<Hexagram yao={Yao[]} label={string} width? lineHeight? gap? />` 与 `<Trigram number={number} label={string} width? lineHeight? gap? />`（React 组件）

- [ ] **Step 1: 写失败的测试**

`src/__tests__/hexagram-lines.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { trigramGeometry } from '../ui/components/hexagram-lines'

describe('trigramGeometry', () => {
  it('阳爻是一条整线', () => {
    const g = trigramGeometry(['yang'], { width: 60, lineHeight: 5, gap: 5 })
    expect(g.width).toBe(60)
    expect(g.height).toBe(5)
    expect(g.lines).toEqual([{ x: 0, y: 0, width: 60, height: 5 }])
  })

  it('阴爻是中间断开的两段', () => {
    const g = trigramGeometry(['yin'], { width: 60, lineHeight: 5, gap: 6 })
    expect(g.lines).toEqual([
      { x: 0, y: 0, width: 27, height: 5 },
      { x: 33, y: 0, width: 27, height: 5 },
    ])
  })

  it('三爻自下而上排列，y 坐标递减', () => {
    const g = trigramGeometry(['yang', 'yin', 'yang'], { width: 34, lineHeight: 4, gap: 4 })
    expect(g.height).toBe(20)
    const ys = [...new Set(g.lines.map((l) => l.y))]
    expect(ys).toEqual([12, 4, 0]) // 自下而上：初爻 y=12，二爻 y=4，三爻 y=0
  })

  it('六爻高度正确', () => {
    const g = trigramGeometry(['yin', 'yang', 'yin', 'yang', 'yin', 'yang'], {
      width: 64,
      lineHeight: 5,
      gap: 5,
    })
    expect(g.height).toBe(55)
    expect(new Set(g.lines.map((l) => l.y)).size).toBe(6)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test
```

预期：FAIL，报错 `Failed to resolve import "../ui/components/hexagram-lines"`。

- [ ] **Step 3: 写卦象几何实现**

`src/ui/components/hexagram-lines.ts`：

```ts
import type { Yao } from '../../core/bagua'

export interface LineSpec {
  x: number
  y: number
  width: number
  height: number
}

export interface Geometry {
  width: number
  height: number
  /** 自下而上：数组第 0 项是最下面一爻 */
  lines: LineSpec[]
}

export function trigramGeometry(
  yao: Yao[],
  opts: { width: number; lineHeight: number; gap: number },
): Geometry {
  const { width, lineHeight, gap } = opts
  const n = yao.length
  const lines: LineSpec[] = []

  yao.forEach((y, i) => {
    const top = (n - 1 - i) * (lineHeight + gap)
    if (y === 'yang') {
      lines.push({ x: 0, y: top, width, height: lineHeight })
    } else {
      const seg = (width - gap) / 2
      lines.push({ x: 0, y: top, width: seg, height: lineHeight })
      lines.push({ x: seg + gap, y: top, width: seg, height: lineHeight })
    }
  })

  return { width, height: n * lineHeight + (n - 1) * gap, lines }
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test
```

预期：PASS，全部用例通过。

- [ ] **Step 5: 写主题定义**

`src/ui/theme/themes.ts`：

```ts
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
```

`src/ui/theme/theme.css`：

```css
:root,
[data-theme='xuanzhi'] {
  --bg: #F3EEE4;
  --surface: #FBF8F2;
  --ink: #23201C;
  --ink-2: #6E665A;
  --line: #DCD3C2;
  --accent: #B3312B;
  --accent-ink: #FFFFFF;
  --wx-wood: #5B7F5A;
  --wx-fire: #B3312B;
  --wx-earth: #A8863F;
  --wx-metal: #8A8A8A;
  --wx-water: #2F4A6B;
}

[data-theme='xuanjin'] {
  --bg: #0E0E10;
  --surface: #17171A;
  --ink: #E9E4D8;
  --ink-2: #8C867A;
  --line: #2C2C31;
  --accent: #C9A85C;
  --accent-ink: #141414;
  --wx-wood: #6E9E6C;
  --wx-fire: #D0483E;
  --wx-earth: #C9A85C;
  --wx-metal: #A8A8A8;
  --wx-water: #4A6FA5;
}

[data-theme='qingci'] {
  --bg: #EAEFEC;
  --surface: #FFFFFF;
  --ink: #22312F;
  --ink-2: #556B67;
  --line: #CFDAD6;
  --accent: #A8382F;
  --accent-ink: #FFFFFF;
  --wx-wood: #4E7C5E;
  --wx-fire: #B8483C;
  --wx-earth: #A98B4E;
  --wx-metal: #7E8C8C;
  --wx-water: #2E5670;
}
```

- [ ] **Step 6: 写卦象组件**

`src/ui/components/Hexagram.tsx`：

```tsx
import { getGua, type Yao } from '../../core/bagua'
import { trigramGeometry } from './hexagram-lines'

interface HexagramProps {
  yao: Yao[]
  label: string
  width?: number
  lineHeight?: number
  gap?: number
}

export function Hexagram({ yao, label, width = 64, lineHeight = 5, gap = 5 }: HexagramProps) {
  const g = trigramGeometry(yao, { width, lineHeight, gap })
  return (
    <svg
      width={g.width}
      height={g.height}
      viewBox={`0 0 ${g.width} ${g.height}`}
      role="img"
      aria-label={label}
      style={{ display: 'block', color: 'var(--ink)' }}
    >
      {g.lines.map((l, i) => (
        <rect key={i} x={l.x} y={l.y} width={l.width} height={l.height} fill="currentColor" />
      ))}
    </svg>
  )
}

interface TrigramProps {
  number: number
  label: string
  width?: number
  lineHeight?: number
  gap?: number
}

export function Trigram({ number, label, width = 34, lineHeight = 4, gap = 4 }: TrigramProps) {
  return (
    <Hexagram
      yao={getGua(number).yao}
      label={label}
      width={width}
      lineHeight={lineHeight}
      gap={gap}
    />
  )
}
```

- [ ] **Step 7: 引入主题样式**

把 `src/main.tsx` 的 import 区改成：

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './ui/theme/theme.css'
import './styles/global.css'
```

- [ ] **Step 8: 验证构建与测试**

```bash
npm test && npm run build
```

预期：测试全绿，`tsc --noEmit` 与 `vite build` 无报错。

- [ ] **Step 9: 提交**

```bash
git add src/ui src/main.tsx src/__tests__/hexagram-lines.test.ts
git commit -m "feat: 三套主题与 SVG 卦象组件"
```

---

### Task 8: 首页

**Files:**
- Create: `src/ui/pages/Home.tsx`
- Create: `src/ui/pages/Settings.tsx`
- Create: `src/ui/types.ts`
- Modify: `src/App.tsx`
- Modify: `src/styles/global.css`

**Interfaces:**
- Consumes: `calculateLifeNumber`、`validateBirthDate`（`src/core/life-number.ts`）；`THEMES`、`DEFAULT_THEME`、`ThemeId`（`src/ui/theme/themes.ts`）
- Produces:
  - `interface Birth { year: number; month: number; day: number; gender: '男' | '女' }`
  - `App` 内部状态与视图切换（阶段一不引入路由库）
  - `<Home onSubmit={(b: Birth) => void} onOpenSettings={() => void} />`
  - `<Settings theme={ThemeId} onThemeChange={(t: ThemeId) => void} onBack={() => void} />`

- [ ] **Step 1: 写首页组件**

`src/ui/pages/Home.tsx`：

```tsx
import { useState } from 'react'
import { validateBirthDate } from '../../core/life-number'
import type { Birth } from '../types'

interface Props {
  onSubmit: (birth: Birth) => void
  onOpenSettings: () => void
}

export function Home({ onSubmit, onOpenSettings }: Props) {
  const [date, setDate] = useState('')
  const [gender, setGender] = useState<'男' | '女' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const today = new Date()
  const max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`

  function handleSubmit() {
    if (!date) {
      setError('请选择出生日期')
      return
    }
    if (!gender) {
      setError('请选择性别')
      return
    }
    const [y, m, d] = date.split('-').map(Number)
    const result = validateBirthDate(y, m, d)
    if (!result.ok) {
      setError(result.reason)
      return
    }
    setError(null)
    onSubmit({ year: y, month: m, day: d, gender })
  }

  return (
    <div className="page">
      <header className="topbar">
        <span className="topbar-title">生命数字</span>
        <button className="topbar-link" onClick={onOpenSettings}>
          设置
        </button>
      </header>

      <main className="home">
        <h1 className="home-title">起卦</h1>
        <p className="home-sub">输入出生日期与性别，推演生命数字</p>

        <label className="field-label" htmlFor="birthdate">
          出生日期
        </label>
        <input
          id="birthdate"
          className="field-input"
          type="date"
          min="1900-01-01"
          max={max}
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            setError(null)
          }}
        />

        <span className="field-label">性别</span>
        <div className="segmented" role="radiogroup" aria-label="性别">
          {(['男', '女'] as const).map((g) => (
            <button
              key={g}
              role="radio"
              aria-checked={gender === g}
              className={gender === g ? 'segmented-item active' : 'segmented-item'}
              onClick={() => {
                setGender(g)
                setError(null)
              }}
            >
              {g}
            </button>
          ))}
        </div>

        {error && <p className="field-error">{error}</p>}

        <button className="primary-button" onClick={handleSubmit}>
          起卦
        </button>
      </main>
    </div>
  )
}
```

- [ ] **Step 2: 写共享类型**

`src/ui/types.ts`：

```ts
export interface Birth {
  year: number
  month: number
  day: number
  gender: '男' | '女'
}
```

- [ ] **Step 3: 写设置页（阶段一只含主题）**

`src/ui/pages/Settings.tsx`：

```tsx
import { THEMES, type ThemeId } from '../theme/themes'

interface Props {
  theme: ThemeId
  onThemeChange: (t: ThemeId) => void
  onBack: () => void
}

export function Settings({ theme, onThemeChange, onBack }: Props) {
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
      </main>
    </div>
  )
}
```

- [ ] **Step 4: 换掉 App 空壳**

`src/App.tsx`：

```tsx
import { useEffect, useState } from 'react'
import { Home } from './ui/pages/Home'
import { Settings } from './ui/pages/Settings'
import { DEFAULT_THEME, type ThemeId } from './ui/theme/themes'
import type { Birth } from './ui/types'

type View = 'home' | 'report' | 'settings'

export default function App() {
  const [view, setView] = useState<View>('home')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  if (view === 'settings') {
    return (
      <Settings
        theme={theme}
        onThemeChange={setTheme}
        onBack={() => setView('home')}
      />
    )
  }

  if (view === 'report' && birth) {
    return (
      <main className="app">
        <p>报告页将在下一个任务完成</p>
        <button className="topbar-link" onClick={() => setView('home')}>
          返回首页
        </button>
      </main>
    )
  }

  return (
    <Home
      onSubmit={(b) => {
        setBirth(b)
        setView('report')
      }}
      onOpenSettings={() => setView('settings')}
    />
  )
}
```

- [ ] **Step 5: 补页面样式**

把以下内容追加到 `src/styles/global.css` 末尾：

```css
.page { max-width: 480px; margin: 0 auto; min-height: 100%; padding: 0 16px 32px; }
.topbar { display: flex; align-items: center; justify-content: space-between; height: 52px; }
.topbar-title { font-size: 13px; letter-spacing: 0.25em; color: var(--ink-2); }
.topbar-link { font-size: 13px; color: var(--ink-2); min-width: 44px; min-height: 44px; }
.topbar-spacer { min-width: 44px; }

.home { padding-top: 40px; }
.home-title { font-size: 32px; letter-spacing: 0.2em; font-weight: 600; }
.home-sub { font-size: 13px; color: var(--ink-2); margin: 8px 0 32px; }

.field-label { display: block; font-size: 12px; letter-spacing: 0.3em; color: var(--ink-2); margin: 20px 0 8px; }
.field-input {
  width: 100%; min-height: 48px; padding: 0 14px; font-size: 16px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface);
}
.field-input:focus { border-color: var(--accent); }
.field-error { font-size: 13px; color: var(--accent); margin-top: 12px; }

.segmented { display: flex; gap: 8px; }
.segmented-item {
  flex: 1; min-height: 48px; font-size: 16px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface);
}
.segmented-item.active { border-color: var(--accent); color: var(--accent); }

.primary-button {
  width: 100%; min-height: 48px; margin-top: 32px; font-size: 16px; letter-spacing: 0.3em;
  background: var(--accent); color: var(--accent-ink); border-radius: 10px;
}

.settings { padding-top: 24px; }
.section-title { font-size: 12px; letter-spacing: 0.4em; color: var(--ink-2); margin-bottom: 12px; font-weight: 400; }
.theme-item {
  display: block; width: 100%; text-align: left; padding: 14px 16px; margin-bottom: 8px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface);
}
.theme-item.active { border-color: var(--accent); }
.theme-name { display: block; font-size: 16px; }
.theme-desc { display: block; font-size: 12px; color: var(--ink-2); margin-top: 4px; }
```

- [ ] **Step 6: 验证构建**

```bash
npm run build
```

预期：`tsc --noEmit` 与 `vite build` 无报错。

- [ ] **Step 7: 手动走查首页**

```bash
npm run tauri dev
```

逐项确认：

1. 首页显示「起卦」标题、出生日期输入框、性别两项、「起卦」按钮、「设置」入口。
2. 不选日期直接点「起卦」→ 显示「请选择出生日期」。
3. 选了日期不选性别 → 显示「请选择性别」。
4. 输入 1990-05-15 并选「男」→ 进入报告占位页。
5. 点「设置」→ 看到三套主题，切换后整页配色立即变化；点「返回」回到原页面。
6. 日期输入框点开是系统日期选择器，最大可选到今天。

- [ ] **Step 8: 提交**

```bash
git add src/App.tsx src/ui src/styles/global.css
git commit -m "feat: 首页、设置页（主题切换）与页面样式"
```

---

### Task 9: 报告页即时段

**Files:**
- Create: `src/ui/pages/Report.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles/global.css`

**Interfaces:**
- Consumes:
  - `calculateLifeNumber`、`calculateAge`（`src/core/life-number.ts`）
  - `getGua`、`hexagramYao`（`src/core/bagua.ts`）
  - `getXiang`（`src/core/xiang.ts`）——只取 `element`，用于显示五行，不展示其余取象
  - `getHexagramByCombined`（`src/core/hexagrams.ts`）
  - `relationOf`（`src/core/wuxing.ts`）
  - `<Trigram />`、`<Hexagram />`（`src/ui/components/Hexagram.tsx`）
  - `Birth`（`src/ui/types.ts`）
- Produces: `<Report birth={Birth} onBack={() => void} onOpenSettings={() => void} />`

- [ ] **Step 1: 写报告页组件**

`src/ui/pages/Report.tsx`：

```tsx
import { calculateAge, calculateLifeNumber } from '../../core/life-number'
import { getGua, hexagramYao } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import { relationOf, type Wuxing } from '../../core/wuxing'
import { Hexagram, Trigram } from '../components/Hexagram'
import type { Birth } from '../types'

interface Props {
  birth: Birth
  onBack: () => void
  onOpenSettings: () => void
}

export function Report({ birth, onBack, onOpenSettings }: Props) {
  const { year, month, day, gender } = birth
  const result = calculateLifeNumber(year, month, day)
  const age = calculateAge(year, month, day)

  const innateGua = getGua(result.innate)
  const acquiredGua = getGua(result.acquired)
  const innateXiang = getXiang(result.innate)
  const acquiredXiang = getXiang(result.acquired)

  // 先天作下卦、后天作上卦
  const hexagram = getHexagramByCombined(result.combined)
  const relation = relationOf(
    innateXiang.element.value as Wuxing,
    acquiredXiang.element.value as Wuxing,
  )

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

      <p className="report-meta">
        {year}年{month}月{day}日 · {gender} · {age} 周岁
      </p>

      <div className="report-number">{result.combined}</div>
      <div className="report-hexname">{hexagram.name}</div>

      <div className="gua-pair">
        <div className="gua-card">
          <Trigram number={result.innate} label={`${innateGua.name}卦`} />
          <div className="gua-name">{innateGua.name}</div>
          <div className="gua-meta">先天 · {innateXiang.element.value}</div>
        </div>

        <div className="gua-relation">
          <div className="gua-relation-text">{relation.wuxingText}</div>
          <div className="gua-relation-sub">{relation.relation}</div>
        </div>

        <div className="gua-card">
          <Trigram number={result.acquired} label={`${acquiredGua.name}卦`} />
          <div className="gua-name">{acquiredGua.name}</div>
          <div className="gua-meta">后天 · {acquiredXiang.element.value}</div>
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
          先天数：{result.sum} ÷ 8 余 {result.sum % 8}
          {result.sum % 8 === 0 ? '（余 0 作 8）' : ''} → {result.innate}（{innateGua.name}）
        </li>
        <li>
          归元：{result.sum} → {result.root}
        </li>
        <li>
          后天数：{result.root} ÷ 8 余 {result.root % 8}
          {result.root % 8 === 0 ? '（余 0 作 8）' : ''} → {result.acquired}（{acquiredGua.name}）
        </li>
        <li>
          组合数：{result.combined} → 上{acquiredGua.name}下{innateGua.name} = {hexagram.name}
        </li>
      </ol>
    </div>
  )
}
```

- [ ] **Step 2: 接进 App**

把 `src/App.tsx` 里的报告占位分支替换为：

```tsx
  if (view === 'report' && birth) {
    return (
      <Report
        birth={birth}
        onBack={() => setView('home')}
        onOpenSettings={() => setView('settings')}
      />
    )
  }
```

并在文件顶部补 import：

```tsx
import { Report } from './ui/pages/Report'
```

- [ ] **Step 3: 补报告页样式**

把以下内容追加到 `src/styles/global.css` 末尾：

```css
.report-meta { text-align: center; font-size: 13px; color: var(--ink-2); margin-top: 8px; }
.report-number { text-align: center; font-size: 64px; line-height: 1.1; letter-spacing: 0.06em; font-weight: 600; margin-top: 4px; }
.report-hexname { text-align: center; font-size: 18px; letter-spacing: 0.35em; padding-left: 0.35em; color: var(--accent); margin: 4px 0 20px; }

.gua-pair { display: flex; align-items: center; gap: 8px; }
.gua-card {
  flex: 1; text-align: center; padding: 14px 8px 12px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface);
}
.gua-card svg { margin: 0 auto 8px; }
.gua-name { font-size: 22px; letter-spacing: 0.1em; }
.gua-meta { font-size: 12px; color: var(--ink-2); margin-top: 2px; }
.gua-relation { min-width: 56px; text-align: center; }
.gua-relation-text { font-size: 13px; color: var(--ink); }
.gua-relation-sub { font-size: 12px; color: var(--ink-2); margin-top: 2px; }

.hexagram-block { display: flex; flex-direction: column; align-items: center; margin: 24px 0 8px; }
.hexagram-caption { font-size: 12px; letter-spacing: 0.2em; color: var(--ink-2); margin-top: 8px; }

.steps { list-style: none; font-size: 15px; line-height: 1.8; }
.steps li { padding: 6px 0; border-bottom: 1px solid var(--line); }
```

- [ ] **Step 4: 验证构建与测试**

```bash
npm test && npm run build
```

预期：测试全绿，构建无报错。

- [ ] **Step 5: 手动走查报告页**

```bash
npm run tauri dev
```

逐项确认：

1. 输入 1990-05-15、选「男」→ 报告显示「1990年5月15日 · 男 · 36 周岁」（年龄随当天日期变化，按周岁核对）。
2. 大字显示 `63`，下方卦名「火水未济」。
3. 左卡片是坎卦（自下而上：阴、阳、阴），标「先天 · 水」；右卡片是离卦（自下而上：阳、阴、阳），标「后天 · 火」。
4. 中间显示「水克火」与「体克用」。
5. 六爻图自下而上是阴、阳、阴、阳、阴、阳，下方标「上离下坎」。
6. 推演过程五行分别是：`1 + 9 + 9 + 0 + 0 + 5 + 1 + 5 = 30`、`先天数：30 ÷ 8 余 6 → 6（坎）`、`归元：30 → 3`、`后天数：3 ÷ 8 余 3 → 3（离）`、`组合数：63 → 上离下坎 = 火水未济`。
7. 换 1999-12-31 → 组合 `38`。数字和 35 → 先天数 35÷8 余 3（离），**先天数一行显示「余 3」**；归元 35→8，后天数 8÷8 余 0 → 8（坤），**只有后天数一行显示「余 0 作 8」**。
8. 换 2000-01-05 → 数字和 8，先天数与后天数两行**都**显示「余 0 作 8」，组合 `88`，卦名「坤为地」，六爻全为阴爻。
9. 换 2000-01-06 → 数字和 9，先天与后天都是 1（乾），组合 `11`，卦名「乾为天」，六爻全为阳爻。
9. 切换三套主题，报告页配色跟随变化，文字始终清晰可读。
10. 界面上不出现方位、家庭角色、身体部位、动物、植物、时令这些取象字段。

- [ ] **Step 6: 更新 CLAUDE.md**

把 `CLAUDE.md` 全文替换为：

```markdown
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
- `xiang.ts` — 《说卦传》取象多维数据，每条带出处标注
- `wuxing.ts` — 五行生克与体用关系
- `hexagrams.ts` — 六十四卦：卦名、卦辞、大象传、现代意象

### 界面（src/ui/）
- `theme/` — 三套主题（宣纸墨色、玄黑夜金、青瓷淡彩）
- `components/` — SVG 卦象组件
- `pages/` — 首页、报告页、设置页

### 关键约定
- 计算公式：先天数 = 出生日期各位数字之和 % 8（余 0 作 8）；后天数 = 数字和归元到个位后 % 8（余 0 作 8）；组合数 = 先天数与后天数拼接
- 组合数解卦：先天数作下卦，后天数作上卦
- 卦象一律用 SVG 线条绘制，不用 ☰ 这类字符
- 取象数据只作大模型的知识底座，不在界面上展示
- 不做年龄阶段模型（易经无据）
- 不缓存测算结果与对话记录

## 设计文档

- `docs/superpowers/specs/2026-12-04-life-number-app-design.md` — 完整设计
- `docs/superpowers/plans/` — 分阶段实施计划
```

- [ ] **Step 7: 提交**

```bash
git add src/ CLAUDE.md
git commit -m "feat: 报告页即时段（数字、卦象、五行关系、推演过程）"
```

---

## 阶段一验收

全部任务完成后，按顺序确认：

1. `npm test` 全绿。
2. `npm run build` 无报错。
3. `npm run tauri dev` 能启动，手动走查 Task 8 Step 7 与 Task 9 Step 5 的每一项都通过。
4. `git log --oneline` 能看到每个任务的提交。
5. 界面上没有出现取象字段（方位、家庭、身体、动物、植物、时令）。

阶段一不做的事（留给阶段二、三）：模型调用、画像、等待动画、追问面板、API 配置与钥匙串、主题持久化、PDF 导出、各平台打包。
