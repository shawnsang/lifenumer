import { useMemo, useRef, useState } from 'react'
import { calculateLifeNumber, validateBirthDate } from '../../core/life-number'
import { BaguaRing } from '../components/BaguaRing'
import type { Birth } from '../types'

interface Props {
  onSubmit: (birth: Birth) => void
  onOpenSettings: () => void
}

const GENDERS = ['男', '女'] as const

export function Home({ onSubmit, onOpenSettings }: Props) {
  const [date, setDate] = useState('')
  const [gender, setGender] = useState<'男' | '女' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const genderRefs = useRef<Array<HTMLButtonElement | null>>([])

  const today = new Date()
  const max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`

  /** 日期有效时本地算出先天数与后天数，交给八卦环预览；无效或未填时不高亮 */
  const preview = useMemo(() => {
    if (!date) return null
    const [y, m, d] = date.split('-').map(Number)
    if (!validateBirthDate(y, m, d).ok) return null
    const result = calculateLifeNumber(y, m, d)
    return { innate: result.innate, acquired: result.acquired, year: y, month: m, day: d }
  }, [date])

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

  /** radiogroup 的方向键导航：选中即移动焦点（WAI-ARIA radiogroup 模式） */
  function selectGender(index: number) {
    const g = GENDERS[index]
    if (!g) return
    setGender(g)
    setError(null)
    genderRefs.current[index]?.focus()
  }

  function handleGenderKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = GENDERS.length - 1
    let next: number | null = null
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    selectGender(next)
  }

  /** roving tabindex：整个 radiogroup 在 Tab 序列里只占一个停靠点 */
  function tabIndexFor(index: number): number {
    if (gender === null) return index === 0 ? 0 : -1
    return GENDERS[index] === gender ? 0 : -1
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
        <BaguaRing
          innate={preview?.innate ?? null}
          acquired={preview?.acquired ?? null}
          date={preview ? { year: preview.year, month: preview.month, day: preview.day } : null}
        />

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
        <div
          className="capsule"
          role="radiogroup"
          aria-label="性别"
          data-value={gender ?? ''}
        >
          <span className="capsule-thumb" aria-hidden="true" />
          {GENDERS.map((g, index) => (
            <button
              key={g}
              ref={(el) => {
                genderRefs.current[index] = el
              }}
              role="radio"
              aria-checked={gender === g}
              tabIndex={tabIndexFor(index)}
              className="capsule-item"
              onClick={() => selectGender(index)}
              onKeyDown={(event) => handleGenderKeyDown(event, index)}
            >
              {g}
            </button>
          ))}
        </div>

        {error && <p className="field-error">{error}</p>}

        <button className="primary-button" onClick={handleSubmit}>
          取象推演
        </button>
      </main>
    </div>
  )
}
