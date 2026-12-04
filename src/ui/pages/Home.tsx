import { useRef, useState } from 'react'
import { validateBirthDate } from '../../core/life-number'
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
          {GENDERS.map((g, index) => (
            <button
              key={g}
              ref={(el) => {
                genderRefs.current[index] = el
              }}
              role="radio"
              aria-checked={gender === g}
              tabIndex={tabIndexFor(index)}
              className={gender === g ? 'segmented-item active' : 'segmented-item'}
              onClick={() => selectGender(index)}
              onKeyDown={(event) => handleGenderKeyDown(event, index)}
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
