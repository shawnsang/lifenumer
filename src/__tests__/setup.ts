import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

/**
 * vitest 未开启 globals 时，@testing-library/react 不会自动注册 afterEach 清理，
 * 渲染出来的 DOM 会跨用例残留。此处显式清理，避免测试之间互相污染。
 */
afterEach(() => {
  cleanup()
})
