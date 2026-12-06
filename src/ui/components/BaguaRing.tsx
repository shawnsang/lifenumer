import type { CSSProperties } from 'react'
import { getGua, type GuaNumber } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import type { Wuxing } from '../../core/wuxing'
import { MANSIONS, STARS, DIPPER, DIPPER_LINES } from '../../core/mansions'
import { projectStar, skyRotation } from '../../core/sky'
import { solarTermForDate } from '../../core/solar-term'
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

function pointsOf(hips: readonly number[], scale: number): string {
  return hips
    .map((hip) => {
      const { ra, dec } = STARS[hip]
      const p = projectStar(ra, dec, scale)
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

  const today = new Date()
  const term = solarTermForDate(
    date?.year ?? today.getFullYear(),
    date?.month ?? today.getMonth() + 1,
    date?.day ?? today.getDate(),
  )
  /** 整片天的旋转角，交给 CSS transform；星点坐标按未旋转投影，避免转两次 */
  const rotation = skyRotation(term.handleAzimuth)

  return (
    <div className="bagua">
      <div className="bagua-ring" role="group" aria-label="八卦环">
        <svg
          className="bagua-sky"
          viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE}`}
          aria-hidden="true"
          data-sky-rotation={rotation.toFixed(3)}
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
                    )}
                  />
                ))}
                {mansion.stars.map((hip, i) => {
                  const { ra, dec } = STARS[hip]
                  const p = projectStar(ra, dec, SKY_SCALE)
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
                )}
              />
            ))}
            {DIPPER.map((hip, i) => {
              const { ra, dec } = STARS[hip]
              const p = projectStar(ra, dec, SKY_SCALE)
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
      <p className="bagua-term">
        {term.name} · 斗柄指{term.branch}
      </p>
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
