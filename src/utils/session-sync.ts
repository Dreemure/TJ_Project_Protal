/**
 * 多标签页会话同步。
 *
 * <p>门户的 access token 存在 **sessionStorage**（每个标签页各一份），
 * 而 refresh token 是 **HttpOnly Cookie**（同一浏览器共享）。这带来两个跨标签页问题：</p>
 * <ol>
 *   <li>一个标签页退出登录后，其它标签页仍拿着旧 token，下一次请求才 401；</li>
 *   <li>一个标签页刷新 token 后（refresh Cookie 会轮换），其它标签页再拿旧 token 请求，
 *       或者拿已被消费的 refresh Cookie 去刷新，都会 401。</li>
 * </ol>
 *
 * <p>这里用 {@link BroadcastChannel} 广播「登出」和「新 token」两类事件；
 * 不支持 BroadcastChannel 的浏览器（以及部分内嵌 WebView）降级为
 * `localStorage` + `storage` 事件。storage 事件天然不会回到发送方，
 * BroadcastChannel 也不会投递给自己的发送实例，因此不会形成广播回环。</p>
 *
 * <p><b>不广播的路径</b>：收到远端事件后写本地 store 必须走
 * {@code broadcast: false}，否则 A → B → A 会无限转发同一条消息。
 * 具体见 `stores/user.ts` 的 `applyRemoteToken` / `applyRemoteLogout`。</p>
 */

/** BroadcastChannel 名称（同源标签页共享） */
const CHANNEL_NAME = 'tj-portal-session'
/** localStorage 降级通道的 key */
const STORAGE_KEY = 'tj-portal-session-event'
/** 消息版本，便于以后扩展字段 */
const MESSAGE_VERSION = 1

/** 同步事件：退出登录，或换成了新 token */
export type SessionMessage = { type: 'logout' } | { type: 'token'; token: string }

/** 带协议元数据的内部消息（联合类型不能用 interface extends，这里用交叉） */
type SessionEnvelope = SessionMessage & {
  version: number
  /** 唯一 id，仅用于调试 / 排查重复投递 */
  id: string
  /** 发送时间戳（毫秒） */
  at: number
}

/** 注册给会话同步模块的回调 */
export interface SessionSyncHandlers {
  /** 其它标签页退出登录 */
  onLogout: () => void
  /** 其它标签页拿到了新 token */
  onToken: (token: string) => void
}

let channel: BroadcastChannel | null = null
let storageListener: ((event: StorageEvent) => void) | null = null
let handlers: SessionSyncHandlers | null = null

/** 当前环境是否支持 BroadcastChannel（jsdom / 老 WebView 可能没有） */
function supportsBroadcastChannel(): boolean {
  return typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
}

/** 生成唯一消息 id（不依赖 crypto，兼容非安全上下文） */
function createMessageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * 把事件投递到其它标签页。
 *
 * <p>优先 BroadcastChannel；构造失败（部分 WebView 会抛异常）或环境不支持时
 * 写 localStorage 触发 storage 事件。两种通道都失败时静默放弃 ——
 * 会话同步是旁路能力，不能影响登录 / 退出主流程。</p>
 *
 * @param message 会话事件
 */
function publish(message: SessionMessage): void {
  if (typeof window === 'undefined') return

  const envelope: SessionEnvelope = {
    ...message,
    version: MESSAGE_VERSION,
    id: createMessageId(),
    at: Date.now(),
  }

  if (supportsBroadcastChannel()) {
    try {
      if (!channel) channel = new BroadcastChannel(CHANNEL_NAME)
      channel.postMessage(envelope)
      return
    } catch {
      // BroadcastChannel 不可用：落到 storage 降级通道
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope))
  } catch {
    // 隐私模式 / 存储被禁用：同步不可用，但本地登录态仍正常
  }
}

/**
 * 校验并分发一条消息。
 *
 * @param raw 从 BroadcastChannel 或 storage 拿到的事件
 */
function dispatch(raw: unknown): void {
  if (!raw || typeof raw !== 'object') return
  // 来自其它标签页的任意数据：只按用到的字段做窄化，不信任它的形状
  const message = raw as { version?: number; type?: string; token?: unknown }
  if (message.version !== MESSAGE_VERSION) return

  if (message.type === 'logout') {
    handlers?.onLogout()
    return
  }
  if (message.type === 'token' && typeof message.token === 'string' && message.token !== '') {
    handlers?.onToken(message.token)
  }
}

/** storage 降级通道的监听器 */
function onStorage(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY || !event.newValue) return
  try {
    dispatch(JSON.parse(event.newValue))
  } catch {
    // 非本模块写入的脏数据：忽略
  }
}

/**
 * 初始化会话同步（整个应用只调用一次，HMR 时重复调用会先清理旧监听）。
 *
 * @param nextHandlers 收到远端事件后的处理函数
 * @returns 清理函数
 */
export function initSessionSync(nextHandlers: SessionSyncHandlers): () => void {
  disposeSessionSync()
  handlers = nextHandlers

  if (supportsBroadcastChannel()) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME)
      channel.addEventListener('message', (event: MessageEvent) => dispatch(event.data))
      return disposeSessionSync
    } catch {
      // 构造失败：继续尝试 storage 降级
      channel = null
    }
  }

  if (typeof window !== 'undefined') {
    storageListener = onStorage
    window.addEventListener('storage', storageListener)
  }
  return disposeSessionSync
}

/**
 * 清理监听（测试 / HMR 使用）。
 */
export function disposeSessionSync(): void {
  if (channel) {
    try {
      channel.close()
    } catch {
      // 忽略关闭异常
    }
    channel = null
  }
  if (storageListener && typeof window !== 'undefined') {
    window.removeEventListener('storage', storageListener)
    storageListener = null
  }
  handlers = null
}

/** 广播「已退出登录」 */
export function broadcastLogout(): void {
  publish({ type: 'logout' })
}

/**
 * 广播「换成了新 token」。
 *
 * @param token 新的 access token（空值不广播，避免被误判为登录）
 */
export function broadcastToken(token: string): void {
  if (!token) return
  publish({ type: 'token', token })
}
