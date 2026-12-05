import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type { AppSettings, ChatRequestPayload } from './types'

/** 是否运行在 Tauri 容器里；浏览器里跑 Vite dev 时为 false */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

function needTauri(): void {
  if (!isTauri()) {
    throw new Error('当前环境无法调用本地服务，请用桌面应用运行')
  }
}

export async function getSettings(): Promise<AppSettings> {
  needTauri()
  const settings = await invoke<AppSettings>('get_settings')
  return {
    baseUrl: settings.baseUrl ?? '',
    model: settings.model ?? '',
    theme: settings.theme ?? 'xuanzhi',
  }
}

/** 串行写链：把「读-改-写」整体放进临界区，避免两条写入路径交错覆盖 */
let writeChain: Promise<unknown> = Promise.resolve()

export async function saveSettings(settings: AppSettings): Promise<void> {
  needTauri()
  await invoke('save_settings', { settings })
}

/**
 * 局部更新配置：只改 patch 里的字段，其余保持存储里的现值。
 *
 * 读与写必须落在同一条串行链上：Tauri 的 command 跑在线程池上、可并发无序，
 * 而配置存储是「后落盘者覆盖文件」。两条写入路径（切主题 / 保存表单）
 * 若各自读改写，就会互相覆盖——界面显示新值、落盘却是旧值，下次启动才暴露。
 */
export function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const next = writeChain.then(async () => {
    const current = await getSettings()
    await saveSettings({ ...current, ...patch })
  })
  // 失败的写入不阻断后续写入，只把错误交给调用方
  writeChain = next.catch(() => undefined)
  return next
}

export async function setApiKey(key: string): Promise<void> {
  needTauri()
  await invoke('set_api_key', { key })
}

export async function clearApiKey(): Promise<void> {
  needTauri()
  await invoke('clear_api_key')
}

export async function hasApiKey(): Promise<boolean> {
  needTauri()
  return invoke<boolean>('has_api_key')
}

export async function testConnection(): Promise<string> {
  needTauri()
  return invoke<string>('test_connection')
}

export interface StreamCallbacks {
  onChunk(text: string): void
  onDone(): void
  onError(message: string): void
}

/**
 * 发起一次流式请求。
 *
 * 事件监听必须先于命令注册：Rust 侧 chat_stream 立刻返回 requestId，
 * 内容由后台任务随后推来，所以先监听再 invoke 不会漏内容。
 *
 * 监听器不能在 invoke 返回后立刻解除：命令返回只代表「已受理」，
 * chunk / done / error 事件都还在路上。真正解除的时机是 done 或 error 到达，
 * 或者 invoke 本身失败。
 *
 * 本函数在命令返回后就 resolve，不等流结束；调用方用回调推进状态。
 */
export async function streamChat(
  request: ChatRequestPayload,
  callbacks: StreamCallbacks,
): Promise<void> {
  needTauri()
  const unlisteners: Array<() => void> = []
  let settled = false
  // 只解除一次；done / error / invoke 失败三条路径都会走到
  const cleanup = (): void => {
    if (settled) return
    settled = true
    unlisteners.forEach((unlisten) => unlisten())
  }
  try {
    unlisteners.push(
      await listen<{ requestId: string; text: string }>('llm://chunk', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onChunk(event.payload.text)
        }
      }),
    )
    unlisteners.push(
      await listen<{ requestId: string }>('llm://done', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onDone()
          cleanup()
        }
      }),
    )
    unlisteners.push(
      await listen<{ requestId: string; message: string }>('llm://error', (event) => {
        if (event.payload.requestId === request.requestId) {
          callbacks.onError(event.payload.message)
          cleanup()
        }
      }),
    )
    await invoke('chat_stream', { request })
  } catch (error) {
    callbacks.onError(error instanceof Error ? error.message : String(error))
    cleanup()
  }
}

/** 生成一个本次会话内唯一的请求 ID */
let counter = 0
export function newRequestId(): string {
  counter += 1
  return `req-${Date.now()}-${counter}`
}
