# 首页「取象」改版实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 首页标题与按钮改为「取象」「取象推演」，新增缓慢自转的八卦环（填入出生日期后亮起先天、后天两卦并给出物象与颜色提示），性别选择改为单枚胶囊。

**Architecture:** 新增纯展示组件 `BaguaRing`，只接收先天数与后天数（各为 1–8 或 null），自己从 `src/core/` 取卦名、五行、动物、色并算出组合卦名。首页负责校验日期、本地计算生命数字，把两个数传给 `BaguaRing`，并保留原有 radiogroup 语义改外观。所有动画走 CSS，`prefers-reduced-motion` 下静止。

**Tech Stack:** React 19、TypeScript、Vitest + Testing Library、纯 CSS（无动画库）。

**Spec:** `docs/superpowers/specs/2026-12-06-home-bagua-ring-design.md`

## Global Constraints

- 卦象一律用 SVG 线条绘制，不用 ☰ 这类字符。
- 提示文字与色点只取 `src/core/xiang/` 的数据，不另写文案；色名只在《说卦传》有据时出现（兑、离、艮无色名）。
- 性别不做卦象对应，不用乾/坤对应男/女。
- 实时预览只在本地计算，不发网络请求。
- 不改报告页、不改推演算法与卦序、不改三套主题的配色变量。
- 动画遵守 `prefers-reduced-motion`。

## Review Focus

- 出生日期填了但不合法（晚于今天、早于 1900、不存在的日期）：环上不高亮、无提示行，环心仍是「生命数字」。
- 先天数与后天数相同：同一卦同时标为先天与后天，只高亮一次，提示两行都出。
- 离卦动物「雉、鳖、蟹、龟」较长：环上不截断、不与相邻槽位重叠。
- 开启「减少动态效果」：环不自转、入场不错峰、滑块不滑动，静态高亮仍可见。
- 未选性别时胶囊不显示滑块，选中后滑块在所选项下方。

---

### Task 1: BaguaRing 组件

**Files:**
- Create: `src/ui/components/BaguaRing.tsx`
- Modify: `src/styles/global.css`
- Test: `src/__tests__/bagua-ring.test.tsx`

**Interfaces:**
- Consumes: `getGua`（`src/core/bagua.ts`）、`getXiang`（`src/core/xiang/index.ts`）、`getHexagramByCombined`（`src/core/hexagrams.ts`）、`Trigram`（`src/ui/components/Hexagram.tsx`）。
- Produces: `export function BaguaRing(props: { innate: number | null; acquired: number | null }): JSX.Element`。DOM 约定：外层 `.bagua`；环 `.bagua-ring`（`role="group"`，`aria-label="八卦环"`）；八个槽位 `.bagua-ring-slot`，带 `data-gua`（1–8）与 `data-active`（`"true"`/`"false"`）；环心 `.bagua-ring-center`；提示区 `.bagua-hints`，每行 `p.bagua-hint` 带 `data-role="innate"|"acquired"`。五行色通过内联自定义属性 `--c` 传入（`var(--wx-wood|fire|earth|metal|water)`）。

- [ ] **Step 1: Write the failing test**

`src/__tests__/bagua-ring.test.tsx`：

```tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BaguaRing } from '../ui/components/BaguaRing'

describe('BaguaRing', () => {
  it('八个槽位各有一卦，用 SVG 线条绘制', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot')).toHaveLength(8)
    expect(container.querySelectorAll('.bagua-ring-slot svg')).toHaveLength(8)
    expect(container.textContent).not.toMatch(/[☰☱☲☳☴☵☶☷]/)
  })

  it('槽位显示卦名与动物物象', () => {
    render(<BaguaRing innate={null} acquired={null} />)
    expect(screen.getByText('乾')).toBeTruthy()
    expect(screen.getByText('马')).toBeTruthy()
    expect(screen.getByText('雉、鳖、蟹、龟')).toBeTruthy()
  })

  it('未填日期：不高亮、无提示行、环心显示「生命数字」', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(0)
    expect(container.querySelector('.bagua-hints')).toBeNull()
    expect(screen.getByText('生命数字')).toBeTruthy()
  })

  it('填入 6 与 3：坎与离高亮，环心显示 63 与水火既济', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} />)
    const active = container.querySelectorAll('.bagua-ring-slot[data-active="true"]')
    expect([...active].map((el) => el.getAttribute('data-gua')).sort()).toEqual(['3', '6'])
    expect(screen.getByText('63')).toBeTruthy()
    expect(screen.getByText('水火既济')).toBeTruthy()
  })

  it('提示行：先天坎带色名，后天离无色名', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} />)
    const innate = container.querySelector('.bagua-hint[data-role="innate"]')?.textContent
    const acquired = container.querySelector('.bagua-hint[data-role="acquired"]')?.textContent
    expect(innate).toBe('先天 坎 · 豕 · 赤')
    expect(acquired).toBe('后天 离 · 雉、鳖、蟹、龟')
  })

  it('先天与后天同卦：只高亮一次，提示两行都出', () => {
    const { container } = render(<BaguaRing innate={1} acquired={1} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(1)
    expect(container.querySelectorAll('.bagua-hint')).toHaveLength(2)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx`
Expected: FAIL，`BaguaRing` 模块不存在。

- [ ] **Step 3: Implement `BaguaRing`**

提示行文案：`${先天|后天} ${卦名} · ${动物}`，色非空时追加 ` · ${色}`。槽位角度 `-90deg + (n-1) * 45deg`，经内联 `--a`、`--i`（序号，用于入场错峰）、`--c`（五行色）传入。

- [ ] **Step 4: Add styles in `src/styles/global.css`**

环容器固定尺寸（直径约 280px），`.bagua-ring-wheel` 用 `bagua-spin` 关键帧自转（120s linear infinite），`.bagua-ring-slot` 用同周期反向关键帧 `bagua-counter` 保持文字正向；槽位内部 `.bagua-ring-slot-body` 负责入场淡入与高亮放大；高亮光晕用独立元素 `.bagua-ring-halo`（`background: var(--c)` + `opacity` + `blur`），不依赖 `color-mix`。`@media (prefers-reduced-motion: reduce)` 下关掉三处动画与过渡。

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx`
Expected: PASS，6 项通过。

- [ ] **Step 6: Commit**

```bash
git add src/ui/components/BaguaRing.tsx src/__tests__/bagua-ring.test.tsx src/styles/global.css
git commit -m "feat(ui): add bagua ring with xiang hints"
```

---

### Task 2: 首页接入

**Files:**
- Modify: `src/ui/pages/Home.tsx`
- Modify: `src/styles/global.css`
- Modify: `src/__tests__/app-navigation.test.tsx:19,27,35`
- Test: `src/__tests__/home-preview.test.tsx`

**Interfaces:**
- Consumes: `BaguaRing`（Task 1）、`calculateLifeNumber` 与 `validateBirthDate`（`src/core/life-number.ts`）。
- Produces: 首页标题 `h1.home-title` 文案「取象」，副标题「生命数字计算 · 易经取象推演」，主按钮文案「取象推演」；性别胶囊 `.capsule`（`role="radiogroup"`，`aria-label="性别"`，`data-value` 为 `'男'|'女'|''`），内含 `.capsule-thumb`（`aria-hidden`）与两个 `role="radio"` 按钮。

- [ ] **Step 1: Write the failing test**

`src/__tests__/home-preview.test.tsx`：

```tsx
import { describe, it, expect } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import { Home } from '../ui/pages/Home'

describe('首页取象预览', () => {
  it('标题与按钮文案', () => {
    render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    expect(screen.getByRole('heading', { name: '取象' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '取象推演' })).toBeTruthy()
    expect(screen.queryByText('起卦')).toBeNull()
  })

  it('填入有效日期后出现先天与后天提示', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '1990-05-15' } })
    expect(container.querySelector('.bagua-hint[data-role="innate"]')?.textContent).toBe('先天 坎 · 豕 · 赤')
    expect(container.querySelector('.bagua-hint[data-role="acquired"]')?.textContent).toBe('后天 离 · 雉、鳖、蟹、龟')
  })

  it('日期无效时不显示提示', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '2099-01-01' } })
    expect(container.querySelector('.bagua-hints')).toBeNull()
  })

  it('性别胶囊：选中后 data-value 跟随，未选时为空', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const capsule = container.querySelector('.capsule') as HTMLElement
    expect(capsule.getAttribute('data-value')).toBe('')
    fireEvent.click(screen.getByRole('radio', { name: '女' }))
    expect(capsule.getAttribute('data-value')).toBe('女')
  })
})
```

同时把 `src/__tests__/app-navigation.test.tsx` 里三处「起卦」改为：第 19、35 行的 heading 名改为 `取象`，第 27 行的 `buttonByText('起卦')` 改为 `buttonByText('取象推演')`。

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/home-preview.test.tsx src/__tests__/app-navigation.test.tsx`
Expected: FAIL，标题与按钮文案仍是「起卦」，`.capsule` 与提示不存在。

- [ ] **Step 3: Implement the Home changes**

日期预览用 `useMemo`：`date` 为空或 `validateBirthDate` 不通过时传 `null`，否则用 `calculateLifeNumber` 的 `innate`/`acquired`。胶囊保留现有 `selectGender`、方向键与 roving tabindex 逻辑，只换类名与结构。

- [ ] **Step 4: Add capsule styles in `src/styles/global.css`**

`.capsule` 为两列网格、圆角胶囊、内边距 4px；`.capsule-thumb` 绝对定位占半宽，`opacity: 0`，`[data-value='男']` 时 `opacity: 1`、`[data-value='女']` 时 `opacity: 1` 且 `translateX(100%)`，`transition` 走 transform 与 opacity；选中项文字用 `--accent-ink`。减少动态效果时去掉过渡。

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run`
Expected: PASS，全部测试通过。

- [ ] **Step 6: Commit**

```bash
git add src/ui/pages/Home.tsx src/styles/global.css src/__tests__/home-preview.test.tsx src/__tests__/app-navigation.test.tsx
git commit -m "feat(ui): home takes bagua ring and capsule gender switch"
```

---

### Task 3: 约定更新与全量验证

**Files:**
- Modify: `CLAUDE.md`
- Modify: `docs/superpowers/specs/2026-12-04-life-number-app-design.md`

**Interfaces:**
- Consumes: Task 1、Task 2 的完成状态。
- Produces: 无新接口。

- [ ] **Step 1: Update the convention in `CLAUDE.md`**

把「取象数据只作大模型的知识底座，不在界面上展示」改为「取象数据主要作大模型的知识底座；仅首页八卦环作物象与颜色提示，报告页不展示」。

- [ ] **Step 2: Update the design doc**

`docs/superpowers/specs/2026-12-04-life-number-app-design.md` 里首页「起卦」字样改为「取象推演」，与新文案一致。

- [ ] **Step 3: Run full verification**

Run: `npm test && npm run build && git diff --check`
Expected: 全部通过，退出码 0。

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md docs/superpowers/specs/2026-12-04-life-number-app-design.md
git commit -m "docs: home page uses quxiang wording"
```
