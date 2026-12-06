# 首页星图改版实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把首页八卦环的星图换成 28 宿真实星位，北斗按真实星位重画并随节气旋转，八卦按后天方位固定排布。

**Architecture:** 三个纯 TypeScript 核心模块（节气、28 宿数据、极投影）加一个组件改版。星图与北斗画在同一个 SVG 里，整片天绕北天极旋转一个由节气算出的角度；八卦环固定不动，作为方位盘。

**Tech Stack:** TypeScript 7、React 19、Vitest 5、@testing-library/react、纯 CSS（无第三方图形库）。

## Global Constraints

- **本计划不含 git 提交步骤。** 用户要求未经明确指示不提交、不推送；每步只改文件、跑测试，不执行 `git commit` / `git push`。
- 设计依据：`docs/superpowers/specs/2026-12-06-home-sky-chart-design.md`。
- 卦象一律用 SVG 线条绘制，不用 ☰ ☱ ☲ ☳ ☴ ☵ ☶ ☷ 这类字符。
- 动画遵守 `prefers-reduced-motion`。
- 不读取、询问或输出 API key。
- 不缓存测算结果与对话记录。
- 不使用星等数据。
- 不改动先天数/后天数的计算公式，仍是先天八卦数序。
- 28 宿宿名不显示在界面上。
- `src/core/` 下的模块是纯 TypeScript，不引入 React 或 DOM。
- 测试命令：`npm test`（Vitest，单次运行）。类型检查与构建：`npm run build`。
- 核心模块的导出命名、参数顺序、返回类型必须与本计划「Interfaces」块完全一致，后续任务按此调用。

---

### Task 1: 节气与斗柄方位

**Files:**
- Create: `src/core/solar-term.ts`
- Test: `src/__tests__/solar-term.test.ts`

**Interfaces:**
- Consumes: 无。
- Produces:
  ```ts
  export interface SolarTerm {
    index: number          // 0–23，0 = 立春
    name: string           // 节气名
    longitude: number      // 太阳视黄经，度，0–360
    handleAzimuth: number  // 斗柄方位角，度，0–360；子 = 0 正北，卯 = 90 正东
    branch: string         // 斗柄所指地支
  }
  export const SOLAR_TERMS: readonly string[]
  export const BRANCHES: readonly string[]
  export function solarLongitude(year: number, month: number, day: number): number
  export function solarTermOf(longitude: number): SolarTerm
  export function solarTermForDate(year: number, month: number, day: number): SolarTerm
  ```

- [ ] **Step 1: 写失败测试**

创建 `src/__tests__/solar-term.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import {
  SOLAR_TERMS,
  BRANCHES,
  solarLongitude,
  solarTermOf,
  solarTermForDate,
} from '../core/solar-term'

describe('solar-term', () => {
  it('24 个节气名自立春起，顺序正确', () => {
    expect(SOLAR_TERMS).toHaveLength(24)
    expect(SOLAR_TERMS[0]).toBe('立春')
    expect(SOLAR_TERMS[3]).toBe('春分')
    expect(SOLAR_TERMS[9]).toBe('夏至')
    expect(SOLAR_TERMS[15]).toBe('秋分')
    expect(SOLAR_TERMS[21]).toBe('冬至')
    expect(SOLAR_TERMS[23]).toBe('大寒')
  })

  it('12 地支自子起', () => {
    expect(BRANCHES).toEqual(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'])
  })

  it('黄经落在 15° 网格上时得到对应节气', () => {
    expect(solarTermOf(315).name).toBe('立春')
    expect(solarTermOf(0).name).toBe('春分')
    expect(solarTermOf(90).name).toBe('夏至')
    expect(solarTermOf(180).name).toBe('秋分')
    expect(solarTermOf(270).name).toBe('冬至')
    expect(solarTermOf(300).name).toBe('大寒')
  })

  it('12 个节上斗柄指向月建地支', () => {
    const cases: [number, number, string][] = [
      [315, 60, '寅'], // 立春
      [345, 90, '卯'], // 惊蛰
      [15, 120, '辰'], // 清明
      [45, 150, '巳'], // 立夏
      [75, 180, '午'], // 芒种
      [105, 210, '未'], // 小暑
      [135, 240, '申'], // 立秋
      [165, 270, '酉'], // 白露
      [195, 300, '戌'], // 寒露
      [225, 330, '亥'], // 立冬
      [255, 0, '子'], // 大雪
      [285, 30, '丑'], // 小寒
    ]
    for (const [longitude, azimuth, branch] of cases) {
      const term = solarTermOf(longitude)
      expect(term.handleAzimuth).toBe(azimuth)
      expect(term.branch).toBe(branch)
    }
  })

  it('黄经负值与超界值按 360 循环', () => {
    expect(solarTermOf(-45).name).toBe(solarTermOf(315).name)
    expect(solarTermOf(675).name).toBe(solarTermOf(315).name)
  })

  it('太阳黄经每天前进约 0.9856°', () => {
    const delta = solarLongitude(2026, 3, 21) - solarLongitude(2026, 3, 20)
    expect(delta).toBeGreaterThan(0.97)
    expect(delta).toBeLessThan(1.0)
  })

  it('春分前后黄经在 0° 附近', () => {
    const lambda = solarLongitude(2026, 3, 21)
    expect(lambda).toBeGreaterThanOrEqual(0)
    expect(lambda).toBeLessThan(2)
  })

  it('节气中段日期得到正确节气名', () => {
    expect(solarTermForDate(2026, 1, 15).name).toBe('小寒')
    expect(solarTermForDate(2026, 2, 20).name).toBe('雨水')
    expect(solarTermForDate(2026, 4, 10).name).toBe('清明')
    expect(solarTermForDate(2026, 6, 25).name).toBe('夏至')
    expect(solarTermForDate(2026, 9, 28).name).toBe('秋分')
    expect(solarTermForDate(2026, 12, 6).name).toBe('小雪')
    expect(solarTermForDate(2026, 12, 25).name).toBe('冬至')
  })

  it('solarTermForDate 与 solarTermOf(solarLongitude) 结果一致', () => {
    const a = solarTermForDate(1990, 5, 15)
    const b = solarTermOf(solarLongitude(1990, 5, 15))
    expect(a).toEqual(b)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/solar-term.test.ts`
Expected: FAIL，报错指向 `../core/solar-term` 找不到模块。

- [ ] **Step 3: 写实现**

创建 `src/core/solar-term.ts`：

```ts
/**
 * 节气与斗柄方位。
 *
 * 太阳视黄经用 Meeus《Astronomical Algorithms》第 25 章的低精度公式，
 * 误差约 0.01°（约 15 分钟），取当天 12:00 UT。
 *
 * 斗柄方位是传统月建规则（正月建寅、二月建卯……），不是星历实测。
 */

/** 24 节气，自立春（太阳视黄经 315°）起，每 15° 一格 */
export const SOLAR_TERMS: readonly string[] = Object.freeze([
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑',
  '立秋', '处暑', '白露', '秋分', '寒露', '霜降',
  '立冬', '小雪', '大雪', '冬至', '小寒', '大寒',
])

/** 12 地支，自子（正北）起，每 30° 一格 */
export const BRANCHES: readonly string[] = Object.freeze([
  '子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥',
])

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

function mod360(deg: number): number {
  return ((deg % 360) + 360) % 360
}

/** 公历日期 0 时 UT 的儒略日 */
function julianDay(year: number, month: number, day: number): number {
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5
}

const RAD = Math.PI / 180

/** 太阳视黄经，度，0–360。取该日期 12:00 UT。 */
export function solarLongitude(year: number, month: number, day: number): number {
  const jd = julianDay(year, month, day) + 0.5
  const t = (jd - 2451545.0) / 36525
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
  const m = 357.52911 + 35999.05029 * t - 0.0001537 * t * t
  const mr = m * RAD
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mr) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mr) +
    0.000289 * Math.sin(3 * mr)
  const omega = 125.04 - 1934.136 * t
  const apparent = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD)
  return mod360(apparent)
}

/** 由太阳视黄经定节气与斗柄方位 */
export function solarTermOf(longitude: number): SolarTerm {
  const lambda = mod360(longitude)
  const index = Math.floor(mod360(lambda - 315) / 15)
  const handleAzimuth = mod360(lambda - 255)
  return {
    index,
    name: SOLAR_TERMS[index],
    longitude: lambda,
    handleAzimuth,
    branch: BRANCHES[Math.floor(handleAzimuth / 30)],
  }
}

/** 由公历日期定节气与斗柄方位 */
export function solarTermForDate(year: number, month: number, day: number): SolarTerm {
  return solarTermOf(solarLongitude(year, month, day))
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/solar-term.test.ts`
Expected: PASS，9 个用例全绿。

- [ ] **Step 5: 跑全量测试确认没有回归**

Run: `npm test`
Expected: PASS，原有 26 个测试文件仍全绿。

---

### Task 2: 28 宿与北斗数据

**Files:**
- Create: `src/core/mansions.ts`
- Test: `src/__tests__/mansions.test.ts`

**Interfaces:**
- Consumes: 无。
- Produces:
  ```ts
  export interface Star { hip: number; ra: number; dec: number }
  export interface Mansion { name: string; stars: number[]; lines: number[][] }
  export const STARS: Readonly<Record<number, Star>>
  export const MANSIONS: readonly Mansion[]
  export const DIPPER: readonly number[]
  export const DIPPER_LINES: readonly number[][]
  ```

- [ ] **Step 1: 写失败测试**

创建 `src/__tests__/mansions.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { STARS, MANSIONS, DIPPER, DIPPER_LINES } from '../core/mansions'

describe('mansions', () => {
  it('28 宿齐全', () => {
    expect(MANSIONS).toHaveLength(28)
    const names = MANSIONS.map((m) => m.name)
    for (const n of [
      '角宿', '亢宿', '氐宿', '房宿', '心宿', '尾宿', '箕宿',
      '斗宿', '牛宿', '女宿', '虚宿', '危宿', '室宿', '壁宿',
      '奎宿', '娄宿', '胃宿', '昴宿', '毕宿', '觜宿', '参宿',
      '井宿', '鬼宿', '星宿', '张宿', '翼宿', '轸宿',
    ]) {
      expect(names).toContain(n)
    }
  })

  it('共 161 颗唯一星', () => {
    expect(Object.keys(STARS)).toHaveLength(161)
  })

  it('每颗星的赤经赤纬在合法范围', () => {
    for (const star of Object.values(STARS)) {
      expect(star.ra).toBeGreaterThanOrEqual(0)
      expect(star.ra).toBeLessThan(360)
      expect(star.dec).toBeGreaterThanOrEqual(-90)
      expect(star.dec).toBeLessThanOrEqual(90)
    }
  })

  it('每宿连线索引都在该宿星数范围内，且至少两星一连线', () => {
    for (const m of MANSIONS) {
      expect(m.stars.length).toBeGreaterThanOrEqual(2)
      expect(m.lines.length).toBeGreaterThanOrEqual(1)
      for (const chain of m.lines) {
        expect(chain.length).toBeGreaterThanOrEqual(2)
        for (const i of chain) {
          expect(Number.isInteger(i)).toBe(true)
          expect(i).toBeGreaterThanOrEqual(0)
          expect(i).toBeLessThan(m.stars.length)
        }
      }
    }
  })

  it('每宿与北斗引用的星都能在 STARS 里查到', () => {
    for (const m of MANSIONS) {
      for (const hip of m.stars) expect(STARS[hip]).toBeDefined()
    }
    for (const hip of DIPPER) expect(STARS[hip]).toBeDefined()
  })

  it('各宿星数合计等于 STARS 总数', () => {
    const total = MANSIONS.reduce((sum, m) => sum + m.stars.length, 0)
    expect(total).toBe(161)
  })

  it('北斗七星：七颗星，一条开链折线，斗口不封', () => {
    expect(DIPPER).toHaveLength(7)
    expect(DIPPER_LINES).toEqual([[0, 1, 2, 3, 4, 5, 6]])
  })

  it('参宿四与天枢坐标与 J2000 一致', () => {
    expect(STARS[27989].ra).toBeCloseTo(88.7929, 3)
    expect(STARS[27989].dec).toBeCloseTo(7.4071, 3)
    expect(STARS[54061].ra).toBeCloseTo(165.932, 3)
    expect(STARS[54061].dec).toBeCloseTo(61.751, 3)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/mansions.test.ts`
Expected: FAIL，报错指向 `../core/mansions` 找不到模块。

- [ ] **Step 3: 写数据文件**

创建 `src/core/mansions.ts`，内容如下（坐标为 Wikidata 按 Hipparcos 编号取到的 J2000 赤经赤纬，勿改数值）：

```ts
/**
 * 28 宿与北斗七星的真实星位与宿内连线。
 *
 * 星位出处：Wikidata，按 Hipparcos 编号（wdt:P528）匹配，
 *   取 wdt:P6257 赤经、wdt:P6258 赤纬，J2000，单位度。
 * 连线出处：Stellarium skycultures/chinese/index.json 的 lines 定义，
 *   下标为各宿内星序。
 *
 * 不含星等：Wikidata 的视星等属性对这批星是脏数据，界面不使用。
 */

export interface Star {
  hip: number
  /** 赤经，度，J2000 */
  ra: number
  /** 赤纬，度，J2000 */
  dec: number
}

export interface Mansion {
  /** 宿名，如「角宿」 */
  name: string
  /** 宿内星的 Hipparcos 编号，下标即连线定义里的星序 */
  stars: number[]
  /** 宿内连线，每条是一串星序下标 */
  lines: number[][]
}

/** [赤经, 赤纬]，度，J2000 */
const RAW: Record<number, readonly [number, number]> = {
  20889: [67.15416772966458, 19.18043420581389],
  20648: [66.37242521667834, 17.92790564835584],
  20455: [65.73372983164, 17.54251383399],
  20205: [64.94834968291876, 15.62764205142473],
  21421: [68.98016279, 16.509302351],
  20885: [67.14374134289625, 15.96228365817306],
  20713: [66.58654508539, 15.61830113545],
  18724: [60.17006548958, 12.49034053806],
  21683: [69.818759146975, 15.91797530508778],
  1067: [3.30896811861917, 15.18359843033889],
  677: [2.096916186, 29.090431118],
  27989: [88.792938991, 7.407063995],
  26727: [85.189694428, -1.942573586],
  26311: [84.053388941, -1.201919136],
  25930: [83.001667056, -0.299095107],
  24436: [78.634467067, -8.201638365],
  25336: [81.282763557, 6.349703264],
  27366: [86.93912016833, -9.66960491861],
  72622: [222.719637892, -16.04177652],
  74392: [228.05537605958, -19.79171089333],
  76333: [233.8815783675, -14.78953551417],
  74785: [229.25128229269, -9.38300332857],
  89341: [273.44087016708, -21.05883168694],
  90496: [276.99266966042, -25.42169849694],
  92041: [281.41412309412124, -26.99078264511139],
  92855: [283.816360406, -26.296724115],
  93864: [286.73501297132, -27.67041563722],
  93506: [285.653042656, -29.880063301],
  65474: [201.298247362, -11.161319485],
  66249: [203.67329732299, -0.59581641531],
  78820: [241.3592999275, -19.80545278278],
  78401: [240.083355346, -22.621706426],
  78265: [239.71297182417, -26.114107945],
  78104: [239.22115099625, -29.21407255139],
  41822: [127.89887483424998, 18.09441817296],
  41909: [128.1770662968105, 20.441164053476],
  42806: [130.82144642293792, 21.46849879999028],
  42911: [131.17124658768913, 18.15430806905417],
  88635: [271.452033745, -30.42408984944],
  89931: [275.24851205687213, -29.82810226259139],
  90185: [276.042993351, -34.384616486],
  89642: [274.40682166228, -36.76169016455],
  35350: [109.523249049, 16.540386257],
  34088: [106.02721349362085, 20.57029846526722],
  32921: [102.88769326208, 21.76114529117],
  32246: [100.98302607917, 25.13112541222],
  30883: [97.24077555917, 20.21213489556],
  30343: [95.740111926, 22.513582746],
  31681: [99.427960429, 16.399280427],
  32362: [101.32235133542, 12.89559197972],
  29655: [93.71935536055373, 22.50678732717083],
  69427: [213.22393688596, -10.27370346148],
  69701: [214.00361781806, -6.00054706236],
  70755: [217.05057875894, -2.22795805996],
  69974: [214.77746945513, -13.37109129502],
  4463: [14.30166783011, 23.41765002312],
  3693: [11.8346904952, 24.26717855048],
  3885: [12.471529224, 27.71028686],
  3031: [9.63894759835, 29.3117531977],
  3092: [9.83167963843, 30.86098357599],
  2912: [9.22021384009, 33.71934341518],
  3881: [12.453526351, 41.07891089536],
  4436: [14.18837114376, 38.4993342711],
  5447: [17.433016173, 35.620557651],
  5175: [16.54667080516, 32.18148860154],
  5586: [17.91507152789001, 30.08963793472],
  6315: [20.28072090463, 28.73820719713],
  6193: [19.86664022127417, 27.26405865523362],
  5742: [18.4372752354, 24.58369761573],
  5571: [17.86341155, 21.03465015583],
  5131: [16.42064696167, 21.47318024306],
  9884: [31.7933571, 23.46241755],
  8903: [28.660045789, 20.808031472],
  8832: [28.382561615, 19.293855275],
  17499: [56.21890367417, 24.11333644917],
  17531: [56.30206575083, 24.46728048056],
  17579: [56.47698521152, 24.55450991618],
  17573: [56.45669400833, 24.36774621111],
  17608: [56.58155767833, 23.94835590111],
  17702: [56.87115230375, 24.10513565194],
  17847: [57.290594105, 24.05341674361],
  100064: [304.5135649821425, -12.54485212019528],
  100345: [305.2527011844837, -14.7814940556269],
  99572: [303.10779404377, -12.61749752766],
  100881: [306.83000777046, -18.21169400823],
  101123: [307.4746224008079, -18.5831831525107],
  101027: [307.215060347, -17.813685909],
  102618: [311.9189565534167, -9.49577692690083],
  103045: [313.1634698625, -8.98331942528],
  102945: [312.857284439, -5.626631084],
  102624: [311.93432910292, -5.02770054944],
  113963: [346.190222691, 15.205267148],
  113881: [345.943572745, 28.082787125],
  109074: [331.44598304792, -0.31984910167],
  109427: [332.5499525505046, 6.197921588205],
  107315: [326.04648391417, 9.87500865333],
  82396: [252.54087838625, -34.29323159306],
  82514: [252.96761814529, -38.04739946400001],
  82671: [253.49886304786997, -42.36202981513001],
  84143: [258.03831522125, -43.23919181278],
  86228: [264.329707721, -42.997827993],
  87073: [266.89617137458, -40.12699704139],
  86670: [265.62198, -39.029983076],
  85927: [263.402167184, -37.103823551],
  85696: [262.69098801167, -37.29581347528],
  12719: [40.8629761644, 27.70714940929],
  13061: [41.9772586465075, 29.24711827201556],
  13209: [42.49597183583, 27.26050722722],
  80112: [245.281667, -25.59279207667],
  80763: [247.35191542, -26.432002612],
  81266: [248.9706368875, -28.2160170875],
  46390: [141.896844596, -8.658599532],
  46509: [142.28721402546, -2.76893945431],
  46776: [142.99552477361, -1.18467135248],
  47431: [144.96400602375, -1.14280930306],
  45811: [140.1208955833592, -9.55570335704889],
  45751: [139.94325689479, -11.9748527477],
  46744: [142.9124349765162, -10.5520317389464],
  106278: [322.88971547833, -5.57117555722],
  104987: [318.95598819687746, 5.24789195240583],
  53740: [164.94360481576, -18.29878622062],
  55705: [171.2205150669, -17.68401187901],
  55598: [170.84117278313, -18.78003559329],
  52943: [162.4062010556029, -16.19364706036556],
  57283: [176.19073323219, -18.35067637211],
  58188: [179.00397547396, -17.15082446898],
  55282: [169.83519729807, -14.77853983596],
  56802: [174.66674200319, -13.20193923812],
  55874: [171.78964869176, -12.35674900144],
  55687: [171.15246338381, -10.85932652882],
  54214: [166.3915883683206, -11.0889333745046],
  53975: [165.6301958083266, -9.9948505734241],
  56633: [174.17045502148, -9.80222270154],
  57587: [177.09786451092, -10.31310449798],
  54682: [167.91449465297, -22.82584804771],
  56245: [172.9481347169724, -20.7764727394234],
  54204: [166.33292728684, -27.29362409765],
  56830: [174.7518426696088, -24.7210934065618],
  48356: [147.86947907884206, -14.84662871334695],
  49841: [152.6470357548103, -12.3541274788236],
  51069: [156.52260893978251, -16.83628860475666],
  49321: [151.0117340615267, -18.1014201106384],
  47452: [145.07652066375, -14.33229651083],
  52085: [159.64561530685, -16.87656518642],
  61359: [188.59681217681, -23.3967602162],
  60965: [187.46606041531, -16.51543274541],
  59803: [183.951545037, -17.541930458],
  59316: [182.53116812521, -22.61976928583],
  60189: [185.14017492944, -22.2159004737],
  61174: [188.01761000770082, -16.19600517093861],
  59199: [182.10340531837, -24.72887559667],
  26207: [83.784490021, 9.934155874],
  26176: [83.7051584875, 9.48957994833],
  26366: [84.22661905356708, 9.2906712530075],
  54061: [165.931964674, 61.751034688],
  53910: [165.46033229797, 56.3824336495],
  58001: [178.4576971525, 53.69475972917],
  59774: [183.85650263625, 57.03261544611],
  62956: [193.5072899675, 55.95982295694],
  65378: [200.981418667, 54.925351972],
  67301: [206.885157342, 49.313266729],
}

export const STARS: Readonly<Record<number, Star>> = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW).map(([hip, [ra, dec]]) => [Number(hip), { hip: Number(hip), ra, dec }]),
  ),
)

/** 28 宿，按东方苍龙、北方玄武、西方白虎、南方朱雀的顺序 */
export const MANSIONS: readonly Mansion[] = Object.freeze([
  { name: '角宿', stars: [65474, 66249], lines: [[0, 1]] },
  { name: '亢宿', stars: [69427, 69701, 70755, 69974], lines: [[0, 1, 2], [0, 3]] },
  { name: '氐宿', stars: [72622, 74392, 76333, 74785], lines: [[0, 1, 2, 3]] },
  { name: '房宿', stars: [78820, 78401, 78265, 78104], lines: [[0, 1, 2, 3]] },
  { name: '心宿', stars: [80112, 80763, 81266], lines: [[0, 1, 2]] },
  {
    name: '尾宿',
    stars: [82396, 82514, 82671, 84143, 86228, 87073, 86670, 85927, 85696],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7], [6, 8]],
  },
  { name: '箕宿', stars: [88635, 89931, 90185, 89642], lines: [[0, 1, 2, 3]] },
  { name: '斗宿', stars: [89341, 90496, 92041, 92855, 93864, 93506], lines: [[0, 1, 2, 3, 4, 5]] },
  {
    name: '牛宿',
    stars: [100064, 100345, 99572, 100881, 101123, 101027],
    lines: [[0, 1, 2], [1, 3, 4, 5], [1, 5]],
  },
  { name: '女宿', stars: [102618, 103045, 102945, 102624], lines: [[0, 1, 2, 3]] },
  { name: '虚宿', stars: [106278, 104987], lines: [[0, 1]] },
  { name: '危宿', stars: [109074, 109427, 107315], lines: [[0, 1, 2]] },
  { name: '室宿', stars: [113963, 113881], lines: [[0, 1]] },
  { name: '壁宿', stars: [1067, 677], lines: [[0, 1]] },
  {
    name: '奎宿',
    stars: [
      4463, 3693, 3885, 3031, 3092, 2912, 3881, 4436, 5447, 5175, 5586, 6315, 6193, 5742, 5571, 5131,
    ],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0]],
  },
  { name: '娄宿', stars: [9884, 8903, 8832], lines: [[0, 1, 2]] },
  { name: '胃宿', stars: [12719, 13061, 13209], lines: [[0, 1, 2]] },
  { name: '昴宿', stars: [17499, 17531, 17579, 17573, 17608, 17702, 17847], lines: [[0, 1, 2, 3], [0, 4, 5, 6]] },
  {
    name: '毕宿',
    stars: [20889, 20648, 20455, 20205, 21421, 20885, 20713, 18724, 21683],
    lines: [[0, 1, 2, 3], [4, 5, 6, 3], [4, 7]],
  },
  { name: '觜宿', stars: [26207, 26176, 26366], lines: [[0, 1], [0, 2]] },
  {
    name: '参宿',
    stars: [27989, 26727, 26311, 25930, 24436, 25336, 27366],
    lines: [[0, 1, 2, 3, 4], [3, 5], [1, 6]],
  },
  {
    name: '井宿',
    stars: [35350, 34088, 32921, 32246, 30883, 30343, 31681, 32362, 29655],
    lines: [[0, 1, 2, 3], [2, 4, 5], [4, 6, 1], [6, 7], [5, 8]],
  },
  { name: '鬼宿', stars: [41822, 41909, 42806, 42911], lines: [[0, 1, 2, 3]] },
  { name: '星宿', stars: [46390, 46509, 46776, 47431, 45811, 45751, 46744], lines: [[0, 1, 2, 3], [0, 4, 5, 6], [0, 6]] },
  { name: '张宿', stars: [48356, 49841, 51069, 49321, 47452, 52085], lines: [[0, 1, 2, 3], [0, 3], [0, 4], [2, 5]] },
  {
    name: '翼宿',
    stars: [
      53740, 55705, 55598, 52943, 57283, 58188, 55282, 56802, 55874, 55687, 54214, 53975, 56633,
      57587, 54682, 56245, 54204, 56830,
    ],
    lines: [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 4, 2],
      [4, 5],
      [1, 6, 7, 8, 9, 10, 11],
      [9, 12, 13],
      [2, 14, 15, 16, 17],
    ],
  },
  {
    name: '轸宿',
    stars: [61359, 60965, 59803, 59316, 60189, 61174, 59199],
    lines: [[0, 1, 2, 3], [2, 4], [1, 5], [3, 6]],
  },
])

/** 北斗七星，顺序：天枢、天璇、天玑、天权、玉衡、开阳、摇光 */
export const DIPPER: readonly number[] = Object.freeze([
  54061, 53910, 58001, 59774, 62956, 65378, 67301,
])

/**
 * 北斗连线：一条开链折线，天枢→天璇→天玑→天权→玉衡→开阳→摇光。
 * 斗口不封（不画天权→天枢那条边），整体是勺子形。
 */
export const DIPPER_LINES: readonly number[][] = Object.freeze([[0, 1, 2, 3, 4, 5, 6]])
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/mansions.test.ts`
Expected: PASS，8 个用例全绿。

- [ ] **Step 5: 跑全量测试确认没有回归**

Run: `npm test`
Expected: PASS。

---

### Task 3: 极投影与斗柄方位角

**Files:**
- Create: `src/core/sky.ts`
- Test: `src/__tests__/sky.test.ts`

**Interfaces:**
- Consumes: `STARS`、`DIPPER`（来自 `src/core/mansions.ts`，Task 2）。
- Produces:
  ```ts
  export interface SkyPoint { x: number; y: number }
  export function projectStar(ra: number, dec: number, scale: number, rotation?: number): SkyPoint
  export const DIPPER_HANDLE_AZIMUTH: number
  export function skyRotation(azimuth: number): number
  ```

- [ ] **Step 1: 写失败测试**

创建 `src/__tests__/sky.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { projectStar, DIPPER_HANDLE_AZIMUTH, skyRotation } from '../core/sky'

describe('sky', () => {
  it('北天极在原点', () => {
    expect(projectStar(123, 90, 2)).toEqual({ x: 0, y: 0 })
  })

  it('赤经 0°、赤纬 0° 落在正上方（北）', () => {
    const p = projectStar(0, 0, 2)
    expect(p.x).toBeCloseTo(0, 10)
    expect(p.y).toBeCloseTo(-180, 10)
  })

  it('赤经 90°、赤纬 0° 落在正右方（东）', () => {
    const p = projectStar(90, 0, 2)
    expect(p.x).toBeCloseTo(180, 10)
    expect(p.y).toBeCloseTo(0, 10)
  })

  it('半径与 scale 成正比，与赤纬成线性', () => {
    const r1 = Math.hypot(projectStar(30, 60, 1).x, projectStar(30, 60, 1).y)
    const r2 = Math.hypot(projectStar(30, 60, 2).x, projectStar(30, 60, 2).y)
    expect(r2).toBeCloseTo(r1 * 2, 10)
    expect(r1).toBeCloseTo(30, 10)
  })

  it('rotation 让整片天顺时针转同一个角度', () => {
    const a = projectStar(0, 0, 1, 90)
    const b = projectStar(90, 0, 1, 0)
    expect(a.x).toBeCloseTo(b.x, 10)
    expect(a.y).toBeCloseTo(b.y, 10)
  })

  it('未旋转图上斗柄（天权→摇光）方位角约 258°', () => {
    expect(DIPPER_HANDLE_AZIMUTH).toBeCloseTo(258.15, 1)
  })

  it('skyRotation 把斗柄转到指定方位角', () => {
    const rot = skyRotation(60)
    expect(rot).toBeCloseTo(60 - DIPPER_HANDLE_AZIMUTH, 10)
    // 转完之后，天权→摇光 的方位角就是 60°
    const a = projectStar(183.85650263625, 57.03261544611, 1, rot)
    const b = projectStar(206.885157342, 49.313266729, 1, rot)
    const azimuth = ((Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI + 360) % 360
    expect(azimuth).toBeCloseTo(60, 6)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/sky.test.ts`
Expected: FAIL，报错指向 `../core/sky` 找不到模块。

- [ ] **Step 3: 写实现**

创建 `src/core/sky.ts`：

```ts
/**
 * 星图极投影：北天极在原点，角度 = 赤经（顺时针），半径 = (90 − 赤纬) × scale。
 * 屏幕上方为北、右方为东，与斗柄方位角同一套方位。
 */
import { STARS, DIPPER } from './mansions'

export interface SkyPoint {
  x: number
  y: number
}

const RAD = Math.PI / 180

export function projectStar(ra: number, dec: number, scale: number, rotation = 0): SkyPoint {
  const r = (90 - dec) * scale
  const t = (ra + rotation) * RAD
  return { x: r * Math.sin(t), y: -r * Math.cos(t) }
}

/** 方位角：顺时针自北起算，度，0–360 */
function azimuthOf(from: SkyPoint, to: SkyPoint): number {
  return ((Math.atan2(to.x - from.x, -(to.y - from.y)) / RAD) % 360 + 360) % 360
}

/** 未旋转图上「天权 → 摇光」的方位角，度 */
export const DIPPER_HANDLE_AZIMUTH: number = (() => {
  const a = STARS[DIPPER[3]]
  const b = STARS[DIPPER[6]]
  return azimuthOf(projectStar(a.ra, a.dec, 1), projectStar(b.ra, b.dec, 1))
})()

/** 让斗柄指向 azimuth 所需的整片天旋转角，度 */
export function skyRotation(azimuth: number): number {
  return azimuth - DIPPER_HANDLE_AZIMUTH
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/__tests__/sky.test.ts`
Expected: PASS，7 个用例全绿。

- [ ] **Step 5: 跑全量测试确认没有回归**

Run: `npm test`
Expected: PASS。

---

### Task 4: 28 宿真实星图、北斗真实比例、八卦改后天方位并停转

**Files:**
- Modify: `src/ui/components/BaguaRing.tsx`（整文件重写）
- Modify: `src/styles/global.css`（`.bagua-*` 段与 keyframes）
- Test: `src/__tests__/bagua-ring.test.tsx`（整文件重写）

**Interfaces:**
- Consumes: `MANSIONS`、`STARS`、`DIPPER`、`DIPPER_LINES`（Task 2）；`projectStar`（Task 3）。
- Produces:
  ```ts
  export interface SkyDate { year: number; month: number; day: number }
  export function BaguaRing(props: {
    innate: number | null
    acquired: number | null
    date: SkyDate | null
  }
  ```
  `date` 为必填 prop，`null` 表示用今天。Task 5 会把节气旋转接进来；本任务先按 `rotation = 0` 渲染，并在 SVG 上留出 `--sky-rot` 自定义属性（默认 `0deg`）。
  八卦槽位的 DOM 顺序即后天方位顺序（`data-gua` 依次为 6、7、4、5、3、8、2、1），`--a` 自定义属性依次为 `0deg` 到 `315deg`。

- [ ] **Step 1: 写失败测试**

把 `src/__tests__/bagua-ring.test.tsx` 整文件替换为：

```tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BaguaRing } from '../ui/components/BaguaRing'
import { MANSIONS, DIPPER } from '../core/mansions'

describe('BaguaRing', () => {
  it('八个槽位各有一卦，用 SVG 线条绘制', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot')).toHaveLength(8)
    expect(container.querySelectorAll('.bagua-ring-slot svg')).toHaveLength(8)
    expect(container.textContent).not.toMatch(/[☰☱☲☳☴☵☶☷]/)
  })

  it('槽位只显示卦名，不显示动物物象', () => {
    render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(screen.getByText('乾')).toBeTruthy()
    expect(screen.queryByText('马')).toBeNull()
    expect(screen.queryByText('雉、鳖、蟹、龟')).toBeNull()
  })

  it('星图层是 28 宿真实星图：161 颗星，宿内连线按宿数齐备', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const starCount = MANSIONS.reduce((n, m) => n + m.stars.length, 0)
    expect(starCount).toBe(161)
    expect(container.querySelectorAll('.bagua-stars circle')).toHaveLength(161)
    const lineCount = MANSIONS.reduce((n, m) => n + m.lines.length, 0)
    expect(container.querySelectorAll('.bagua-mansion-line')).toHaveLength(lineCount)
  })

  it('星图不显示宿名', () => {
    render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(screen.queryByText('角宿')).toBeNull()
    expect(screen.queryByText('参宿')).toBeNull()
  })

  it('北斗七星：七颗星，一条开链折线，斗口不封', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-dipper circle')).toHaveLength(DIPPER.length)
    const lines = container.querySelectorAll('.bagua-dipper-line')
    expect(lines).toHaveLength(1)
    // 一条折线六个顶点，不闭合
    expect(lines[0].getAttribute('points')?.trim().split(/\s+/)).toHaveLength(7)
  })

  it('未填日期：不显示组合数与卦名，北斗不变淡', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelector('.bagua-ring-center-num')).toBeNull()
    expect(container.querySelector('.bagua-dipper')?.classList.contains('dim')).toBe(false)
  })

  it('未填日期：不高亮、无提示行', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(0)
    expect(container.querySelector('.bagua-hints')).toBeNull()
  })

  it('填入 6 与 3：坎与离高亮，环心显示 63 与水火既济，北斗变淡保留', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    const active = container.querySelectorAll('.bagua-ring-slot[data-active="true"]')
    expect([...active].map((el) => el.getAttribute('data-gua')).sort()).toEqual(['3', '6'])
    expect(screen.getByText('63')).toBeTruthy()
    expect(screen.getByText('水火既济')).toBeTruthy()
    expect(container.querySelectorAll('.bagua-dipper circle')).toHaveLength(7)
    expect(container.querySelector('.bagua-dipper')?.classList.contains('dim')).toBe(true)
  })

  it('提示行：先天坎带色名，后天离只有卦名', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    const innate = container.querySelector('.bagua-hint[data-role="innate"]')?.textContent
    const acquired = container.querySelector('.bagua-hint[data-role="acquired"]')?.textContent
    expect(innate).toBe('先天 坎 · 赤')
    expect(acquired).toBe('后天 离')
  })

  it('先天与后天同卦：只高亮一次，提示两行都出', () => {
    const { container } = render(<BaguaRing innate={1} acquired={1} date={null} />)
    expect(container.querySelectorAll('.bagua-ring-slot[data-active="true"]')).toHaveLength(1)
    expect(container.querySelectorAll('.bagua-hint')).toHaveLength(2)
  })

  it('八卦按后天方位排布：自北起顺时针为坎艮震巽离坤兑乾', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const slots = [...container.querySelectorAll('.bagua-ring-slot')]
    expect(slots.map((el) => el.getAttribute('data-gua'))).toEqual([
      '6', '7', '4', '5', '3', '8', '2', '1',
    ])
  })
})
```

> jsdom 不加载 `global.css`，也不可靠地序列化 CSS 自定义属性，所以「八卦环不自转」与「槽位方位角每 45° 一格」不在单测里断言，改为 Task 6 的浏览器实测目视确认。

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx`
Expected: FAIL，`date` prop 缺失的类型错误与 `.bagua-mansion-line` 找不到。

- [ ] **Step 3: 重写组件**

把 `src/ui/components/BaguaRing.tsx` 整文件替换为：

```tsx
import type { CSSProperties } from 'react'
import { getGua, type GuaNumber } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import type { Wuxing } from '../../core/wuxing'
import { MANSIONS, STARS, DIPPER, DIPPER_LINES } from '../../core/mansions'
import { projectStar } from '../../core/sky'
import { Trigram } from './Hexagram'

/** 五行 → 主题里的五行色变量 */
const WUXING_COLOR: Record<Wuxing, string> = {
  木: 'var(--wx-wood)',
  火: 'var(--wx-fire)',
  土: 'var(--wx-earth)',
  金: 'var(--wx-metal)',
  水: 'var(--wx-water)',
}

/** 后天八卦方位，顺时针自北起：坎北、艮东北、震东、巽东南、离南、坤西南、兑西、乾西北 */
const GUA_NUMBERS: GuaNumber[] = [6, 7, 4, 5, 3, 8, 2, 1]

/** 星图容器边长与中心（px，与 viewBox 一致） */
const SKY_SIZE = 360
const SKY_CENTER = SKY_SIZE / 2

/** 星图比例：1° = 1.35px。28 宿最远离北天极 133.24°，即 179.9px，正好落在容器内 */
const SKY_SCALE = 1.35

/** 星点半径：固定规则，与星等无关。每宿首星（距星）略大 */
const MANSION_STAR_R = 1
const MANSION_HEAD_STAR_R = 1.5
const DIPPER_STAR_R = 1.9
const DIPPER_END_STAR_R = 2.4

function twinkleDelay(hip: number): string {
  return `${(hip % 40) / 10}s`
}

function pointsOf(hips: readonly number[], scale: number, rotation: number): string {
  return hips
    .map((hip) => {
      const { ra, dec } = STARS[hip]
      const p = projectStar(ra, dec, scale, rotation)
      return `${(SKY_CENTER + p.x).toFixed(2)},${(SKY_CENTER + p.y).toFixed(2)}`
    })
    .join(' ')
}

export interface SkyDate {
  year: number
  month: number
  day: number
}

interface Props {
  /** 先天数 1–8，未填或日期无效时为 null */
  innate: number | null
  /** 后天数 1–8，未填或日期无效时为 null */
  acquired: number | null
  /** 用于定节气与斗柄朝向的日期；null 表示用今天 */
  date: SkyDate | null
}

/** 提示行文案：卦名，《说卦传》给了色才追加色名 */
function hintText(label: '先天' | '后天', n: number): string {
  const xiang = getXiang(n)
  const parts = [getGua(n).name]
  if (xiang.color) parts.push(xiang.color.value)
  return `${label} ${parts.join(' · ')}`
}

/**
 * 八卦环：八卦按后天方位固定排布，环内是 28 宿真实星图与北斗七星。
 * 传入先天数与后天数后，对应两卦亮起，北斗变淡作背景，
 * 环心叠上组合数与组合卦名，环下方给出两行提示。
 *
 * 环与星图对读屏隐藏：同样的内容在提示行与报告页里都有。
 */
export function BaguaRing({ innate, acquired, date }: Props) {
  const active = new Set<number>()
  if (innate !== null) active.add(innate)
  if (acquired !== null) active.add(acquired)
  const hasBoth = innate !== null && acquired !== null
  const hexagram = hasBoth ? getHexagramByCombined(`${innate}${acquired}`) : null

  // Task 5 会把 rotation 接到节气上；本任务先按 0 渲染
  const rotation = 0
  void date

  return (
    <div className="bagua">
      <div className="bagua-ring" role="group" aria-label="八卦环">
        <svg
          className="bagua-sky"
          viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE}`}
          aria-hidden="true"
          style={{ '--sky-rot': `${rotation}deg` } as CSSProperties}
        >
          <g className="bagua-stars">
            {MANSIONS.map((mansion) => (
              <g key={mansion.name}>
                {mansion.lines.map((chain, i) => (
                  <polyline
                    key={i}
                    className="bagua-mansion-line"
                    points={pointsOf(
                      chain.map((index) => mansion.stars[index]),
                      SKY_SCALE,
                      rotation,
                    )}
                  />
                ))}
                {mansion.stars.map((hip, i) => {
                  const { ra, dec } = STARS[hip]
                  const p = projectStar(ra, dec, SKY_SCALE, rotation)
                  return (
                    <circle
                      key={hip}
                      className="bagua-star"
                      cx={SKY_CENTER + p.x}
                      cy={SKY_CENTER + p.y}
                      r={i === 0 ? MANSION_HEAD_STAR_R : MANSION_STAR_R}
                      style={{ '--d': twinkleDelay(hip) } as CSSProperties}
                    />
                  )
                })}
              </g>
            ))}
          </g>
          <g className={hexagram ? 'bagua-dipper dim' : 'bagua-dipper'}>
            {DIPPER_LINES.map((chain, i) => (
              <polyline
                key={i}
                className="bagua-dipper-line"
                points={pointsOf(
                  chain.map((index) => DIPPER[index]),
                  SKY_SCALE,
                  rotation,
                )}
              />
            ))}
            {DIPPER.map((hip, i) => {
              const { ra, dec } = STARS[hip]
              const p = projectStar(ra, dec, SKY_SCALE, rotation)
              return (
                <circle
                  key={hip}
                  className="bagua-dipper-star"
                  cx={SKY_CENTER + p.x}
                  cy={SKY_CENTER + p.y}
                  r={i === 0 || i === DIPPER.length - 1 ? DIPPER_END_STAR_R : DIPPER_STAR_R}
                  style={{ '--d': twinkleDelay(hip) } as CSSProperties}
                />
              )
            })}
          </g>
        </svg>
        <div className="bagua-ring-wheel" aria-hidden="true">
          {GUA_NUMBERS.map((n, i) => {
            const gua = getGua(n)
            const xiang = getXiang(n)
            return (
              <div
                key={n}
                className="bagua-ring-slot"
                data-gua={n}
                data-active={active.has(n) ? 'true' : 'false'}
                style={
                  {
                    '--a': `${i * 45}deg`,
                    '--i': String(i),
                    '--c': WUXING_COLOR[xiang.element.value],
                  } as CSSProperties
                }
              >
                <div className="bagua-ring-slot-body">
                  <span className="bagua-ring-halo" />
                  <Trigram number={n} label={`${gua.name}卦`} width={22} lineHeight={3} gap={3} />
                  <span className="bagua-ring-name">
                    <span className="bagua-ring-dot" />
                    {gua.name}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
        <div className="bagua-ring-center">
          {hexagram && (
            <div className="bagua-ring-center-text">
              <span className="bagua-ring-center-num">{`${innate}${acquired}`}</span>
              <span className="bagua-ring-center-name">{hexagram.name}</span>
            </div>
          )}
        </div>
      </div>
      {hasBoth && (
        <div className="bagua-hints">
          <p className="bagua-hint" data-role="innate">
            {hintText('先天', innate)}
          </p>
          <p className="bagua-hint" data-role="acquired">
            {hintText('后天', acquired)}
          </p>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 4: 改样式**

在 `src/styles/global.css` 中，把第 34–103 行（`/* 八卦环：… */` 注释起到 `bagua-twinkle` keyframes 结束）整段替换为：

```css
/* 八卦环：八卦按后天方位固定排布，环内是 28 宿真实星图与北斗七星 */
.bagua { display: flex; flex-direction: column; align-items: center; margin: 4px 0 4px; }
.bagua-ring { position: relative; width: 360px; height: 360px; margin: 0 auto; }
.bagua-sky {
  position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
  transform: rotate(var(--sky-rot, 0deg)); transform-origin: 50% 50%;
  transition: transform 1.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.bagua-mansion-line { fill: none; stroke: var(--ink-2); stroke-width: 0.5; opacity: 0.45; }
.bagua-star {
  fill: var(--ink-2); opacity: 0.55;
  animation: bagua-twinkle 4s ease-in-out infinite; animation-delay: var(--d, 0s);
}
.bagua-ring-wheel { position: absolute; inset: 0; }
.bagua-ring-slot {
  position: absolute; left: 50%; top: 50%; width: 56px;
  transform: translate(-50%, -50%) rotate(var(--a)) translateY(-152px) rotate(calc(-1 * var(--a)));
}
.bagua-ring-slot-body {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 4px 2px; transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1);
  animation: bagua-in 0.7s both; animation-delay: calc(var(--i) * 70ms);
}
.bagua-ring-halo {
  position: absolute; inset: -6px; border-radius: 50%; pointer-events: none;
  background: var(--c); opacity: 0; filter: blur(12px); transition: opacity 0.45s ease;
}
.bagua-ring-slot[data-active='true'] .bagua-ring-slot-body { transform: scale(1.16); }
.bagua-ring-slot[data-active='true'] .bagua-ring-halo { opacity: 0.32; }
.bagua-ring-name { display: flex; align-items: center; gap: 4px; font-size: 13px; letter-spacing: 0.05em; }
.bagua-ring-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--c); }
.bagua-ring-center {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  text-align: center; pointer-events: none;
}
.bagua-dipper { transition: opacity 0.45s ease; }
.bagua-dipper.dim { opacity: 0.22; }
.bagua-dipper-line { fill: none; stroke: var(--accent); stroke-width: 0.9; opacity: 0.75; }
.bagua-dipper-star {
  fill: var(--accent);
  animation: bagua-twinkle 3.6s ease-in-out infinite; animation-delay: var(--d, 0s);
}
.bagua-ring-center-text {
  position: absolute; display: flex; flex-direction: column; align-items: center;
}
.bagua-ring-center-num { font-size: 44px; line-height: 1.1; font-weight: 600; letter-spacing: 0.06em; }
.bagua-ring-center-name { font-size: 13px; letter-spacing: 0.2em; padding-left: 0.2em; color: var(--accent); margin-top: 2px; }
.bagua-hints { margin-top: 8px; text-align: center; }
.bagua-hint { font-size: 13px; line-height: 1.7; color: var(--ink-2); }

@keyframes bagua-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes bagua-twinkle {
  0%, 100% { opacity: 0.18; }
  50% { opacity: 0.85; }
}
```

同时把 `prefers-reduced-motion` 分支（文件末尾）替换为：

```css
@media (prefers-reduced-motion: reduce) {
  .bagua-sky,
  .bagua-star,
  .bagua-dipper-star,
  .bagua-ring-slot-body { animation: none; }
  .bagua-sky,
  .bagua-ring-slot-body,
  .bagua-ring-halo,
  .bagua-dipper,
  .capsule-thumb,
  .capsule-item { transition: none; }
}
```

`bagua-spin` 与 `bagua-counter` 两个 keyframes 已不再被引用，一并删除。

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx`
Expected: PASS，11 个用例全绿。

- [ ] **Step 6: 跑全量测试确认没有回归**

Run: `npm test`
Expected: PASS，全部测试文件全绿。`Home.tsx` 还没传 `date`，但组件在 `date` 缺省时不报错，所以运行时不会失败。

- [ ] **Step 7: 类型检查**

Run: `npx tsc --noEmit`
Expected: 只有 `src/ui/pages/Home.tsx` 缺 `date` prop 一处错误，无其他错误。Task 5 会修掉它。

---

### Task 5: 节气行、整片天按节气旋转、首页传日期

**Files:**
- Modify: `src/ui/components/BaguaRing.tsx`
- Modify: `src/ui/pages/Home.tsx`
- Test: `src/__tests__/bagua-ring.test.tsx`（追加用例）、`src/__tests__/home-preview.test.tsx`（改 `date` 相关断言）

**Interfaces:**
- Consumes: `solarTermForDate`、`SolarTerm`（Task 1）；`skyRotation`（Task 3）；Task 4 的 `BaguaRing` 与 `SkyDate`。
- Produces: 组件在环下方渲染 `<p className="bagua-term">`，内容为 `{节气名} · 斗柄指{地支}`；星图 SVG 的 `--sky-rot` 等于 `skyRotation(term.handleAzimuth)`。

- [ ] **Step 1: 写失败测试**

在 `src/__tests__/bagua-ring.test.tsx` 的 `describe` 内追加：

```tsx
  it('未传日期时显示今天的节气行', () => {
    const { container } = render(<BaguaRing innate={null} acquired={null} date={null} />)
    const text = container.querySelector('.bagua-term')?.textContent ?? ''
    expect(text).toMatch(/^[一-龥]{2} · 斗柄指[一-龥]$/)
  })

  it('传入日期时显示该日期的节气：2026-12-06 为小雪、斗柄指亥', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 12, day: 6 }} />,
    )
    expect(container.querySelector('.bagua-term')?.textContent).toBe('小雪 · 斗柄指亥')
  })

  it('传入日期时显示该日期的节气：2026-02-20 为雨水、斗柄指寅', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 2, day: 20 }} />,
    )
    expect(container.querySelector('.bagua-term')?.textContent).toBe('雨水 · 斗柄指寅')
  })

  it('节气行不随日期是否填写而消失', () => {
    const { container } = render(<BaguaRing innate={6} acquired={3} date={null} />)
    expect(container.querySelector('.bagua-term')).not.toBeNull()
  })

  it('整片天按节气角旋转：北斗折线顶点等于按该节气旋转后的投影', () => {
    const { container } = render(
      <BaguaRing innate={null} acquired={null} date={{ year: 2026, month: 12, day: 6 }} />,
    )
    const rotation = skyRotation(solarTermForDate(2026, 12, 6).handleAzimuth)
    const line = container.querySelector('.bagua-dipper-line') as SVGPolylineElement
    const points = line
      .getAttribute('points')!
      .trim()
      .split(/\s+/)
      .map((p) => p.split(',').map(Number))
    // 1.35 与 180 是组件里的 SKY_SCALE 与 SKY_CENTER，改动它们时这里要同步
    const expected = projectStar(STARS[DIPPER[0]].ra, STARS[DIPPER[0]].dec, 1.35, rotation)
    expect(points[0][0]).toBeCloseTo(180 + expected.x, 1)
    expect(points[0][1]).toBeCloseTo(180 + expected.y, 1)
    // 同一片天：28 宿星点也用同一个旋转角
    const star = container.querySelector('.bagua-star') as SVGCircleElement
    const firstMansion = MANSIONS[0]
    const mansionPoint = projectStar(STARS[firstMansion.stars[0]].ra, STARS[firstMansion.stars[0]].dec, 1.35, rotation)
    expect(Number(star.getAttribute('cx'))).toBeCloseTo(180 + mansionPoint.x, 1)
    expect(Number(star.getAttribute('cy'))).toBeCloseTo(180 + mansionPoint.y, 1)
  })
```

并在文件顶部补上 import（`skyRotation` 之外还需要 `solarTermForDate`、`projectStar`、`STARS`、`DIPPER`、`MANSIONS`）：

```tsx
import { skyRotation, projectStar } from '../core/sky'
import { solarTermForDate } from '../core/solar-term'
import { STARS, DIPPER, MANSIONS } from '../core/mansions'
```

在 `src/__tests__/home-preview.test.tsx` 的 `describe('首页取象预览', …)` 内追加：

```tsx
  it('填入日期后节气行随之改变', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '1990-05-15' } })
    expect(container.querySelector('.bagua-term')?.textContent).toBe('立夏 · 斗柄指巳')
  })

  it('日期无效时节气行退回今天', () => {
    const { container } = render(<Home onSubmit={() => {}} onOpenSettings={() => {}} />)
    const before = container.querySelector('.bagua-term')?.textContent
    fireEvent.change(screen.getByLabelText('出生日期'), { target: { value: '2099-01-01' } })
    expect(container.querySelector('.bagua-term')?.textContent).toBe(before)
  })
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx src/__tests__/home-preview.test.tsx`
Expected: FAIL，`.bagua-term` 找不到；`整片天按节气角旋转…` 的顶点坐标与未旋转投影对不上。

- [ ] **Step 3: 组件接入节气**

在 `src/ui/components/BaguaRing.tsx`：

1. 顶部 import 增加：
   ```tsx
   import { solarTermForDate } from '../../core/solar-term'
   import { skyRotation } from '../../core/sky'
   ```
2. 把 Task 4 里的
   ```tsx
   // Task 5 会把 rotation 接到节气上；本任务先按 0 渲染
   const rotation = 0
   void date
   ```
   替换为：
   ```tsx
   const today = new Date()
   const term = solarTermForDate(
     date?.year ?? today.getFullYear(),
     date?.month ?? today.getMonth() + 1,
     date?.day ?? today.getDate(),
   )
   const rotation = skyRotation(term.handleAzimuth)
   ```
3. 在 `</div>`（`.bagua-ring` 结束）之后、`{hasBoth && (` 之前插入：
   ```tsx
   <p className="bagua-term">
     {term.name} · 斗柄指{term.branch}
   </p>
   ```

- [ ] **Step 4: 首页传日期**

在 `src/ui/pages/Home.tsx` 里，把 `preview` 的 `useMemo` 改为同时产出日期：

```tsx
  /** 日期有效时本地算出先天数与后天数，交给八卦环预览；无效或未填时不高亮 */
  const preview = useMemo(() => {
    if (!date) return null
    const [y, m, d] = date.split('-').map(Number)
    if (!validateBirthDate(y, m, d).ok) return null
    const result = calculateLifeNumber(y, m, d)
    return { innate: result.innate, acquired: result.acquired, year: y, month: m, day: d }
  }, [date])
```

并把 `<BaguaRing …>` 改为：

```tsx
        <BaguaRing
          innate={preview?.innate ?? null}
          acquired={preview?.acquired ?? null}
          date={preview ? { year: preview.year, month: preview.month, day: preview.day } : null}
        />
```

- [ ] **Step 5: 节气行样式**

在 `src/styles/global.css` 的 `.bagua-hints` 之前插入：

```css
.bagua-term { margin-top: 6px; font-size: 13px; letter-spacing: 0.12em; color: var(--ink-2); text-align: center; }
```

- [ ] **Step 6: 跑测试确认通过**

Run: `npx vitest run src/__tests__/bagua-ring.test.tsx src/__tests__/home-preview.test.tsx`
Expected: PASS，16 个 `BaguaRing` 用例与 6 个 `首页取象预览` 用例全绿。（`1990-05-15` 的太阳视黄经是 54.40°，落在立夏 45°–60° 区间，斗柄方位 159.40° 属巳；这两个数已验算过，实现与断言不一致时先查实现。）

- [ ] **Step 7: 跑全量测试**

Run: `npm test`
Expected: PASS，全部测试文件全绿。

- [ ] **Step 8: 类型检查与构建**

Run: `npm run build`
Expected: PASS，`tsc --noEmit` 无错误，Vite 构建成功。

---

### Task 6: 全量验证与浏览器实测

**Files:**
- Modify: `CLAUDE.md`（关键约定补两条）
- Modify: `docs/superpowers/specs/2026-12-06-home-bagua-ring-design.md`（标注已被取代）

**Interfaces:**
- Consumes: Task 1–5 的全部产物。
- Produces: 无新导出。

- [ ] **Step 1: 全量测试、构建与空白检查**

Run: `npm test && npm run build && git diff --check`
Expected: 三条命令全部成功，无输出错误。

- [ ] **Step 2: 浏览器实测首页**

Run（后台）: `npm run dev`
然后用会话内置浏览器打开 `http://localhost:1420`，逐项确认：

- 八卦环 360px，八卦按坎上、艮右上、震右、巽右下、离下、坤左下、兑左、乾左上排布。
- 盯着环看 5 秒：八卦槽位位置不动（已停转），只有星图在换位。
- 环内能看到 28 宿的星点与宿内连线，北斗是勺子形（斗口不封）。
- 环下方有一行节气文案，今天应显示「小雪 · 斗柄指亥」。
- 填入 `1990-05-15`：节气行变成「立夏 · 斗柄指巳」；两卦高亮；环心出现组合数与卦名；北斗变淡。
- 控制台无报错。

测完停掉 dev server。

- [ ] **Step 3: 核对北斗形状**

在同一页面里目视确认北斗七星的斗口没有连线（天权与天枢之间没有线段），斗柄三星依次相连。

- [ ] **Step 4: 更新 CLAUDE.md 约定**

在 `CLAUDE.md` 的「关键约定」小节末尾追加两条：

```markdown
- 首页八卦环按后天八卦方位固定排布（北在上，顺时针：坎、艮、震、巽、离、坤、兑、乾），不自转
- 首页星图为 28 宿真实星位（Wikidata / Hipparcos J2000）+ 宿内连线（Stellarium 中国星官）；北斗按真实比例，随节气旋转，斗口不封
```

- [ ] **Step 5: 标注旧设计文档已取代**

在 `docs/superpowers/specs/2026-12-06-home-bagua-ring-design.md` 的第一行标题下方插入：

```markdown
> 已被 `2026-12-06-home-sky-chart-design.md` 取代：八卦环改为后天方位固定排布，
> 星图改为 28 宿真实星位，北斗按节气旋转。
```

- [ ] **Step 6: 复核改动范围**

Run: `git status --short`
Expected: 只出现本计划涉及的文件（`CLAUDE.md`、两份 docs、`src/core/solar-term.ts`、`src/core/mansions.ts`、`src/core/sky.ts`、`src/ui/components/BaguaRing.tsx`、`src/ui/pages/Home.tsx`、`src/styles/global.css`、四个 `src/__tests__/*` 文件），不出现任何 `git commit` 记录。按用户要求不提交、不推送。

---

## 自查

**规格覆盖**

| 规格条目 | 对应任务 |
| --- | --- |
| 节气计算与斗柄方位角 | Task 1 |
| 28 宿真实星位 + 宿内连线 | Task 2 |
| 极投影与整片天旋转角 | Task 3 |
| 容器 360px、槽位半径 152 | Task 4 |
| 28 宿星图 k=1.35 渲染 | Task 4 |
| 北斗真实比例、斗口不封 | Task 2（数据）、Task 4（渲染） |
| 后天八卦方位 | Task 4（`GUA_NUMBERS` 顺序 + 单测断言） |
| 固定不转 | Task 4（删掉自转动画）、Task 6（浏览器目视确认） |
| 节气行文案 | Task 5 |
| 未填用今天、填了用出生日期 | Task 5 |
| 不用星等 | Task 2（数据不含星等）、Task 4（固定半径规则） |
| 不显示宿名 | Task 4（测试断言） |
| `prefers-reduced-motion` | Task 4 |
| 测试 | Task 1–5 各带自己的测试，Task 6 做全量与浏览器验证 |

**未覆盖的规格条目**：无。

**占位符扫描**：无 TBD / TODO / 「类似 Task N」；每一步都带实际代码或实际命令。

**类型一致性**：`SkyDate` 在 Task 4 定义，Task 5 沿用；`projectStar(ra, dec, scale, rotation?)` 在 Task 3 定义，Task 4/5 按四参调用；`skyRotation` 在 Task 3 定义，Task 5 与测试引用；`solarTermForDate` 在 Task 1 定义，Task 5 引用。

**已验算的期望值**（写入计划前用同一套公式算过，勿凭印象改断言）：

| 日期 | 太阳视黄经 | 节气 | 斗柄方位角 | 地支 |
| --- | --- | --- | --- | --- |
| 2026-01-15 | 295.346° | 小寒 | 40.35° | 丑 |
| 2026-02-20 | 331.858° | 雨水 | 76.86° | 寅 |
| 2026-03-21 | 0.885° | 春分 | 105.88° | 卯 |
| 2026-04-10 | 20.636° | 清明 | 125.64° | 辰 |
| 1990-05-15 | 54.400° | 立夏 | 159.40° | 巳 |
| 2026-06-25 | 93.962° | 夏至 | 198.96° | 午 |
| 2026-09-28 | 185.383° | 秋分 | 290.38° | 酉 |
| 2026-12-06 | 254.373° | 小雪 | 359.37° | 亥 |
| 2026-12-25 | 273.700° | 冬至 | 18.70° | 子 |

未旋转图上「天权 → 摇光」的方位角是 258.1461°；北斗按 1.35 的比例投影后宽约 36px，离环心约 43px。
