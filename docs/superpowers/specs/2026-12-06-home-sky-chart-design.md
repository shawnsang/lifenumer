# 首页星图改版设计：28 宿真实星图 + 北斗按节气旋转

日期：2026-12-06
状态：已与用户确认，待实施

## 背景

首页八卦环目前是：八卦按先天数序排一圈并缓慢自转，环心是手绘的北斗七星，环周围是 28 颗固定种子伪随机星。用户提出三点：

1. 北斗七星的连线像风筝，形状不对。
2. 北斗七星应当旋转，且随节气变化。
3. 八卦环周围的星图应当充分参考 28 星宿的真实星图。

## 已确认的决策

| 议题 | 决策 |
| --- | --- |
| 28 宿星图 | 真实星位 + 宿内连线 |
| 北斗朝向依据 | 未填日期用今天，填了用出生日期的节气 |
| 节气名 | 显示 |
| 构图 | 方案 D：容器放大到 360px，星图按真实比例铺满并延伸到八卦环背后，北斗按真实比例 |
| 八卦排列 | 后天八卦方位，屏幕北在上（与星图、斗柄指向同一套方位） |
| 八卦环自转 | 停转，方位固定 |
| 北斗连线 | 一条开链折线，斗口不封，整体是勺子形 |

## 数据来源

- **星位**：Wikidata，按 Hipparcos 编号（`wdt:P528`）匹配，取 `wdt:P6257` 赤经、`wdt:P6258` 赤纬，J2000。共 169 颗唯一星：28 宿 162 颗 + 北斗 7 颗。已核对参宿四（HIP 27989）88.79°/+7.41° 等与 J2000 一致。
- **星官连线**：Stellarium `skycultures/chinese/index.json`，28 宿与北斗的 `lines` 定义（下标为宿内星序）。
- **星等**：不使用。Wikidata 的 `wdt:P2216` 对这一批星是脏数据（参宿四 21.91、HIP 3031 −83.46、HIP 25336 350.42），星点大小改用固定规则，与星等无关。

## 模块设计

### `src/core/solar-term.ts`

```ts
export interface SolarTerm {
  /** 节气序号 0–23，0 = 立春 */
  index: number
  /** 节气名 */
  name: string
  /** 太阳视黄经，度，0–360 */
  longitude: number
  /** 斗柄方位角，度，0–360；子 = 0 正北，卯 = 90 正东，午 = 180 正南，酉 = 270 正西 */
  handleAzimuth: number
  /** 斗柄所指地支 */
  branch: string
}

export const SOLAR_TERMS: readonly string[]   // 24 项，自立春起
export const BRANCHES: readonly string[]      // 12 地支，自子起
export function solarLongitude(year: number, month: number, day: number): number
export function solarTermOf(longitude: number): SolarTerm
export function solarTermForDate(year: number, month: number, day: number): SolarTerm
```

- `solarLongitude`：Meeus《Astronomical Algorithms》第 25 章低精度公式，取该日期 12:00 UT 的儒略日。误差约 0.01°（约 15 分钟），节气交界处可能与实际交节时刻差几小时。
- 节气判定：`index = floor(((λ − 315) mod 360) / 15)`，每格 15°。λ = 315° 起为立春，λ = 300°–315° 为大寒。
- 斗柄方位角：`handleAzimuth = (λ − 255) mod 360`。立春指寅 60°、惊蛰指卯 90°、清明指辰 120°、立夏指巳 150°、芒种指午 180°、小暑指未 210°、立秋指申 240°、白露指酉 270°、寒露指戌 300°、立冬指亥 330°、大雪指子 0°、小寒指丑 30°。
- 地支：`branch = BRANCHES[floor(handleAzimuth / 30)]`。
- **这是传统月建规则，不是星历实测。** 界面上不声称是实测星历。

### `src/core/mansions.ts`

```ts
export interface Star { hip: number; ra: number; dec: number }
export interface Mansion { name: string; stars: number[]; lines: number[][] }

export const STARS: Readonly<Record<number, Star>>   // 169 颗
export const MANSIONS: readonly Mansion[]            // 28 宿
export const DIPPER: readonly number[]               // 7 个 HIP，顺序：天枢 天璇 天玑 天权 玉衡 开阳 摇光
export const DIPPER_LINES: readonly number[][]       // [[0, 1, 2, 3, 4, 5, 6]]
```

文件头注明两个数据来源。不含星等。

北斗连线是一条开链折线，**斗口不封**：不画天权→天枢那条边，整体呈勺子形。

### `src/core/sky.ts`

```ts
export interface SkyPoint { x: number; y: number }

/** 极投影：半径 = (90 − 赤纬) × scale，角度 = 赤经 + rotation（顺时针，屏幕上方为北） */
export function projectStar(ra: number, dec: number, scale: number, rotation?: number): SkyPoint

/** 未旋转图上「天权 → 摇光」的方位角（度） */
export const DIPPER_HANDLE_AZIMUTH: number

/** 让斗柄指向 azimuth 所需的整片天旋转角（度） */
export function skyRotation(azimuth: number): number
```

`skyRotation(azimuth) = azimuth − DIPPER_HANDLE_AZIMUTH`。北斗与 28 宿共用同一个旋转角，保证是同一片天。

### `src/ui/components/BaguaRing.tsx`

Props 增加 `date: { year: number; month: number; day: number } | null`；`null` 时用今天。

- 容器 280 → 360px；八卦槽位半径 112 → 152；八卦环停转（移除 `bagua-spin` / `bagua-counter`，保留 `bagua-in` 入场淡入）。
- 八卦按后天方位固定排布，顺时针自北起：坎 0°（上）、艮 45°（右上）、震 90°（右）、巽 135°（右下）、离 180°（下）、坤 225°（左下）、兑 270°（左）、乾 315°（左上）。
- 星图层：真实 28 宿星图，`scale = 1.35`，裁剪在半径 180 的圆内，随节气角旋转（CSS `transform` + `transition`）。
- 北斗：真实比例（`scale = 1.35`，约 36px 宽），落在它离北天极 28°–41° 的真实位置上，与星图同层同旋转。填入日期后变淡（`dim`），组合数与卦名仍叠在环心。
- 环下方新增一行节气文案：`{节气名} · 斗柄指{地支}`，例如「立春 · 斗柄指寅」。已有两行卦名提示保留。
- 星图与卦象对读屏隐藏（`aria-hidden`）；节气行是真实文本，不隐藏。

### `src/ui/pages/Home.tsx`

把已校验的日期作为 `date` 传给 `BaguaRing`；未填或校验失败时传 `null`。

### 样式（`src/styles/global.css`）

- `.bagua-ring` 尺寸 280 → 360；槽位 `translateY(-112px)` → `translateY(-152px)`。
- 移除 `.bagua-ring-wheel` 与 `.bagua-ring-slot` 的自转动画及对应 keyframes。
- `.bagua-stars` 由「200s 匀速自转」改为「按节气角定位 + transition」。
- `prefers-reduced-motion` 分支去掉星图旋转的 transition。

## 测试

- `src/__tests__/solar-term.test.ts`：立春/春分/夏至/秋分/冬至所在日期的节气名；24 个节气名与 15° 网格一一对应；方位角在 12 个「节」上分别等于寅卯辰巳午未申酉戌亥子丑；`solarTermOf` 对 0–360 的循环。
- `src/__tests__/mansions.test.ts`：28 宿名称齐全；每宿连线索引都在该宿星数范围内；169 颗星赤经 0–360、赤纬 −90–90；北斗 7 颗且连线为单条开链。
- `src/__tests__/bagua-ring.test.tsx`：8 个槽位按后天方位角度排列；默认显示今天的节气名；传入日期后节气名随之变化；填入日期后两行卦名提示出现。

## 不做

- 不显示 28 宿的宿名（162 颗星 + 连线已经够密）。
- 不使用星等。
- 不改动先天数/后天数的计算公式，仍是先天八卦数序。
- 不做年龄阶段模型。
- 不缓存节气与星图结果。

## 风险

- 首页高度增加 80px。
- 北斗按真实比例只有约 36px，且偏离环心约 43px（真实位置），不再是居中大图；与环心的组合数文字可能部分重叠，靠 `dim` 变淡处理。
- 节气交界日的判定可能与实际交节时刻差几小时。
