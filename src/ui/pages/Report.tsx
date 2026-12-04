import { calculateAge, calculateLifeNumber } from '../../core/life-number'
import { getGua, hexagramYao } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import { relationOf } from '../../core/wuxing'
import { Hexagram, Trigram } from '../components/Hexagram'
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
  const result = calculateLifeNumber(year, month, day)
  const age = calculateAge(year, month, day)

  const innateGua = getGua(result.innate)
  const acquiredGua = getGua(result.acquired)
  const innateElement = getXiang(result.innate).element.value
  const acquiredElement = getXiang(result.acquired).element.value

  // 先天作下卦、后天作上卦
  const hexagram = getHexagramByCombined(result.combined)
  const relation = relationOf(innateElement, acquiredElement)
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
    </div>
  )
}
