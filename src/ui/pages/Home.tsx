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
