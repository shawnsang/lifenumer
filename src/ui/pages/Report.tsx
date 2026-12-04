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

/**
 * 取象表的五行字段类型是宽泛的 string，这里是报告页唯一把它交给五行计算的入口。
 * 键集合用 Record<Wuxing, true> 声明：Wuxing 联合新增成员时，此处编译期就会缺键报错。
 */
const WUXING_KEYS: Record<Wuxing, true> = { 木: true, 火: true, 土: true, 金: true, 水: true }

function isWuxing(value: string): value is Wuxing {
  // 用 hasOwnProperty 而非 in：避免 'constructor' 这类原型链上的键被误判为合法五行
  return Object.prototype.hasOwnProperty.call(WUXING_KEYS, value)
}

/** 取卦的五行；取象表写错时立即抛错，不静默降级 */
function wuxingOf(n: number): Wuxing {
  const value = getXiang(n).element.value
  if (!isWuxing(value)) throw new Error(`取象表五行取值非法：${value}`)
  return value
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
  const result = calculateLifeNumber(year, month, day)
  const age = calculateAge(year, month, day)

  const innateGua = getGua(result.innate)
  const acquiredGua = getGua(result.acquired)
  const innateElement = wuxingOf(result.innate)
  const acquiredElement = wuxingOf(result.acquired)

  // 先天作下卦、后天作上卦
  const hexagram = getHexagramByCombined(result.combined)
  const relation = relationOf(innateElement, acquiredElement)
  const rootChain = digitalRootChain(result.sum)

  return (
    <main className="page">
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
        <li>
          归元：{rootChain.join(' → ')}
        </li>
        <li>
          后天数：{result.root} ÷ 8 {remainderText(result.root)} → {result.acquired}（{acquiredGua.name}）
        </li>
        <li>
          组合数：{result.combined} → 上{acquiredGua.name}下{innateGua.name} = {hexagram.name}
        </li>
      </ol>
    </main>
  )
}
