import { useEffect, useMemo, useRef, useState } from 'react'
import { calculateAge, calculateLifeNumber } from '../../core/life-number'
import { getGua, hexagramYao } from '../../core/bagua'
import { getXiang } from '../../core/xiang'
import { getHexagramByCombined } from '../../core/hexagrams'
import { relationOf } from '../../core/wuxing'
import { buildProfileContext } from '../../core/context'
import { buildProfileMessages } from '../../llm/prompts'
import { hasApiKey, getSettings } from '../../llm/client'
import { buildLocalProfile } from '../../core/local-profile'
import { useChatStream } from '../hooks/useChatStream'
import { Hexagram, Trigram } from '../components/Hexagram'
import { YaoBuildAnimation } from '../components/YaoBuildAnimation'
import { ProfileView } from '../components/ProfileView'
import { FollowUpPanel } from '../panels/FollowUpPanel'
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
  const [configChecked, setConfigChecked] = useState(false)
  const [modelAvailable, setModelAvailable] = useState(false)
  const [animationDone, setAnimationDone] = useState(false)
  const [followUpOpen, setFollowUpOpen] = useState(false)
  const localProfile = useMemo(
    () => buildLocalProfile({ innateXiang, acquiredXiang, hexagram, relation }),
    [innateXiang, acquiredXiang, hexagram, relation],
  )

  /**
   * 已经发起过生成的上下文文本。
   *
   * 严格模式下挂载副作用会跑两遍，没有这道闸就会发出两次请求，
   * 白白多烧一遍 token。alive 标记只能拦住「卸载后还在写状态」，
   * 拦不住两次都在场的副作用，所以这里再记一次已发起的上下文：
   * 同一段上下文只发一次，上下文变了才发新的一次。
   */
  const startedRef = useRef<string | null>(null)

  // 完整配置才启动模型；检查期间保持中性，失败或未配置则使用纯本地画像。
  useEffect(() => {
    let alive = true
    setConfigChecked(false)
    setModelAvailable(false)
    void (async () => {
      try {
        const [hasKey, settings] = await Promise.all([hasApiKey(), getSettings()])
        if (!alive) return
        const configured = hasKey && Boolean(settings.baseUrl.trim()) && Boolean(settings.model.trim())
        setModelAvailable(configured)
        setConfigChecked(true)
        if (configured && startedRef.current !== contextText) {
          startedRef.current = contextText
          startStream(buildProfileMessages(contextText))
        }
      } catch {
        if (!alive) return
        setModelAvailable(false)
        setConfigChecked(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [contextText, startStream])

  const visibleProfile = !configChecked
    ? ''
    : !modelAvailable
      ? localProfile
      : text.trim()
        ? text
        : status === 'done' || status === 'error'
          ? localProfile
          : ''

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
            yao={hexagramYao(result.innate, result.acquired)}
            label={`${hexagram.name}卦`}
          />
          <div className="hexagram-caption">
            上{innateGua.name}下{acquiredGua.name}
          </div>
        </div>

        <details className="derivation">
          <summary className="section-title">推演过程</summary>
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
              组合数：{result.combined} → 上{innateGua.name}下{acquiredGua.name} = {hexagram.name}
            </li>
          </ol>
        </details>

        <h2 className="section-title">人物画像</h2>
        {!configChecked ? (
          <p className="profile-status">正在检查模型配置……</p>
        ) : (
          <>
            {modelAvailable && !animationDone && (
              <YaoBuildAnimation
                yao={hexagramYao(result.innate, result.acquired)}
                onDone={() => setAnimationDone(true)}
              />
            )}
            {(!modelAvailable || animationDone) && visibleProfile && (
              <ProfileView markdown={visibleProfile} />
            )}
            {modelAvailable && status === 'streaming' && animationDone && (
              <p className="profile-status">正在写……</p>
            )}
            {modelAvailable && status === 'error' && (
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
        <button className="secondary-button" onClick={() => setFollowUpOpen(true)}>
          继续追问
        </button>
      </main>

      <FollowUpPanel
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        contextText={contextText}
        profileText={visibleProfile}
      />
    </div>
  )
}
