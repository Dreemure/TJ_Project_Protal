/**
 * 多标签页会话同步测试。
 *
 * 两条通道都要覆盖：BroadcastChannel（主路径）和 storage 事件（老浏览器 / WebView 降级）。
 * session-sync 用模块级变量保存 channel 和 handlers，所以每个用例先 resetModules 再动态导入。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const STORAGE_KEY = 'tj-portal-session-event'

/** 可控的 BroadcastChannel 替身：记录 postMessage，手动触发 message */
class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = []

  readonly name: string
  readonly posted: unknown[] = []
  closed = false
  private listeners = new Set<(event: MessageEvent) => void>()

  constructor(name: string) {
    this.name = name
    FakeBroadcastChannel.instances.push(this)
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void): void {
    if (type === 'message') this.listeners.add(listener)
  }

  postMessage(data: unknown): void {
    this.posted.push(data)
  }

  close(): void {
    this.closed = true
  }

  /** 模拟收到其它标签页的消息 */
  emit(data: unknown): void {
    this.listeners.forEach((listener) => listener({ data } as MessageEvent))
  }
}

const originalBroadcastChannel = window.BroadcastChannel
const originalLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage')

/**
 * 内存版 Storage。
 *
 * <p>Node 25 自带实验性的 `localStorage` 全局，在 jsdom 环境里会盖掉 jsdom 的实现，
 * 表现为 `localStorage.clear is not a function`。测试里换成完全可控的替身，
 * 既避免环境差异，也能直接断言降级通道写进去的原始字符串。</p>
 */
function createStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value),
  }
}

let fakeStorage: Storage

beforeEach(() => {
  vi.resetModules()
  fakeStorage = createStorage()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: fakeStorage,
  })
  FakeBroadcastChannel.instances = []
})

afterEach(async () => {
  const { disposeSessionSync } = await import('@/utils/session-sync')
  disposeSessionSync()
  Object.defineProperty(window, 'BroadcastChannel', {
    configurable: true,
    writable: true,
    value: originalBroadcastChannel,
  })
  if (originalLocalStorage) {
    Object.defineProperty(window, 'localStorage', originalLocalStorage)
  }
})

describe('BroadcastChannel 通道', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'BroadcastChannel', {
      configurable: true,
      writable: true,
      value: FakeBroadcastChannel,
    })
  })

  it('登出事件会 broadcaster 到同源标签页', async () => {
    const { broadcastLogout, initSessionSync } = await import('@/utils/session-sync')
    const onLogout = vi.fn<() => void>()
    initSessionSync({ onLogout, onToken: vi.fn<(token: string) => void>() })

    broadcastLogout()

    const channel = FakeBroadcastChannel.instances[0]!
    expect(channel.name).toBe('tj-portal-session')
    expect(channel.posted).toHaveLength(1)
    expect(channel.posted[0]).toMatchObject({ type: 'logout', version: 1 })
  })

  it('收到 token 事件后回调 onToken，空 token / 错误版本会被忽略', async () => {
    const { initSessionSync } = await import('@/utils/session-sync')
    const onLogout = vi.fn<() => void>()
    const onToken = vi.fn<(token: string) => void>()
    initSessionSync({ onLogout, onToken })

    const channel = FakeBroadcastChannel.instances[0]!
    channel.emit({ type: 'token', token: 'new-token', version: 1 })
    channel.emit({ type: 'token', token: '', version: 1 })
    channel.emit({ type: 'token', token: 'stale', version: 999 })
    channel.emit({ type: 'logout', version: 1 })

    expect(onToken).toHaveBeenCalledTimes(1)
    expect(onToken).toHaveBeenCalledWith('new-token')
    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('dispose 后关闭 channel，不再接收消息', async () => {
    const { broadcastToken, disposeSessionSync, initSessionSync } =
      await import('@/utils/session-sync')
    const onToken = vi.fn<(token: string) => void>()
    initSessionSync({ onLogout: vi.fn<() => void>(), onToken })

    const channel = FakeBroadcastChannel.instances[0]!
    broadcastToken('abc')
    expect(channel.posted).toHaveLength(1)
    expect(channel.posted[0]).toMatchObject({ type: 'token', token: 'abc' })

    disposeSessionSync()
    expect(channel.closed).toBe(true)
    channel.emit({ type: 'token', token: 'late', version: 1 })
    expect(onToken).not.toHaveBeenCalled()
  })
})

describe('storage 降级通道', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'BroadcastChannel', {
      configurable: true,
      writable: true,
      value: undefined,
    })
  })

  it('没有 BroadcastChannel 时写 localStorage，并响应 storage 事件', async () => {
    const { initSessionSync, broadcastToken } = await import('@/utils/session-sync')
    const onToken = vi.fn<(token: string) => void>()
    initSessionSync({ onLogout: vi.fn<() => void>(), onToken })

    broadcastToken('fallback-token')

    const raw = fakeStorage.getItem(STORAGE_KEY)
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ type: 'token', token: 'fallback-token' })

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify({ type: 'token', token: 'remote-token', version: 1 }),
      }),
    )
    expect(onToken).toHaveBeenCalledWith('remote-token')
  })

  it('storage 里的脏数据 / 空 token 不会触发回调', async () => {
    const { initSessionSync } = await import('@/utils/session-sync')
    const onToken = vi.fn<(token: string) => void>()
    initSessionSync({ onLogout: vi.fn<() => void>(), onToken })

    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'not-json' }))
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify({ type: 'token', token: '', version: 1 }),
      }),
    )
    expect(onToken).not.toHaveBeenCalled()
  })
})
