import { act, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { StrictMode, useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { YaoBuildAnimation } from '../ui/components/YaoBuildAnimation'
import { hexagramYao } from '../core/bagua'

/** 动画间隔，测试里统一用这个值推进假时钟 */
const INTERVAL = 350

/**
 * 推进若干爻。
 *
 * 一次只放一个定时器：下一爻的定时器是在上一次重渲染后由副作用重新排的，
 * 而重渲染要等到 act 作用域收尾才发生。所以一轮 act 只能推进一爻，
 * 连续推进必须在每一步之间让 React 完成重渲染。
 */
async function advanceYao(times: number, intervalMs = INTERVAL): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      vi.advanceTimersByTime(intervalMs)
    })
  }
}

describe('逐爻成卦动画', () => {
  it('前提自检：严格模式下挂载副作用确实会跑两遍', () => {
    // 不验证这一条，下面的「严格模式下 onDone 恰好一次」就是空断言
    const effectRuns = vi.fn()
    function Probe() {
      useEffect(() => {
        effectRuns()
      }, [])
      return null
    }
    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    )
    expect(effectRuns).toHaveBeenCalledTimes(2)
  })

  it('初始只画一爻，随后逐爻增加', async () => {
    vi.useFakeTimers()
    const yao = hexagramYao(3, 6)
    render(<YaoBuildAnimation yao={yao} intervalMs={INTERVAL} />)
    expect(screen.getByTestId('yao-count')).toHaveTextContent('1 爻')
    await advanceYao(1)
    expect(screen.getByTestId('yao-count')).toHaveTextContent('2 爻')
    await advanceYao(4)
    expect(screen.getByTestId('yao-count')).toHaveTextContent('6 爻')
    vi.useRealTimers()
  })

  it('六爻画完后回调 onDone', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<YaoBuildAnimation yao={hexagramYao(3, 6)} intervalMs={INTERVAL} onDone={onDone} />)
    await advanceYao(6)
    expect(onDone).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('爻自下而上：画满后第一爻在最下面', async () => {
    vi.useFakeTimers()
    const yao = hexagramYao(3, 6)
    const { container } = render(<YaoBuildAnimation yao={yao} intervalMs={INTERVAL} />)
    await advanceYao(6)
    const ys = Array.from(container.querySelectorAll('svg rect')).map((r) => Number(r.getAttribute('y')))
    // 阳爻一条实线，阴爻两段；总段数由爻本身决定
    const expectedRects =
      yao.filter((y) => y === 'yin').length * 2 + yao.filter((y) => y === 'yang').length
    expect(ys).toHaveLength(expectedRects)
    // 六爻占六层，第一爻在最下面（y 最大）
    expect(new Set(ys).size).toBe(6)
    expect(Math.max(...ys)).toBe(ys[0])
    vi.useRealTimers()
  })

  it('爻画满后 onDone 恰好回调一次', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<YaoBuildAnimation yao={hexagramYao(3, 6)} intervalMs={INTERVAL} onDone={onDone} />)
    await advanceYao(6)
    expect(onDone).toHaveBeenCalledTimes(1)
    // 再推进一段时间，也不该重复回调
    await advanceYao(10)
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('只有一爻时 onDone 恰好回调一次', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<YaoBuildAnimation yao={['yang']} intervalMs={INTERVAL} onDone={onDone} />)
    expect(onDone).toHaveBeenCalledTimes(1)
    await advanceYao(6)
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('间隔极小时 onDone 仍然恰好回调一次', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<YaoBuildAnimation yao={hexagramYao(3, 6)} intervalMs={1} onDone={onDone} />)
    await advanceYao(6, 1)
    expect(screen.getByTestId('yao-count')).toHaveTextContent('6 爻')
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('严格模式下 onDone 恰好回调一次', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(
      <StrictMode>
        <YaoBuildAnimation yao={hexagramYao(3, 6)} intervalMs={INTERVAL} onDone={onDone} />
      </StrictMode>,
    )
    await advanceYao(6)
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('严格模式下只有一爻时 onDone 恰好回调一次', async () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(
      <StrictMode>
        <YaoBuildAnimation yao={['yin']} intervalMs={INTERVAL} onDone={onDone} />
      </StrictMode>,
    )
    expect(onDone).toHaveBeenCalledTimes(1)
    await advanceYao(6)
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('空爻数组不渲染 svg，并视为动画已完成', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    const { container } = render(<YaoBuildAnimation yao={[]} intervalMs={INTERVAL} onDone={onDone} />)
    expect(container.querySelector('svg')).toBeNull()
    expect(onDone).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})
