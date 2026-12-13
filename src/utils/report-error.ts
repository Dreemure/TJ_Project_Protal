/**
 * 前端错误上报（门户端）。
 *
 * <p>把线上偶发、控制台里看不到的错误（window.onerror / 未处理的 Promise / Vue 渲染错误 /
 * 接口业务错误）以最小成本送到 tj-auth，管理端通过 GET /v2/client-errors 聚合查询。</p>
 *
 * <p><b>约束</b>：</p>
 * <ul>
 *   <li>只上报 message / stack / url，<b>不上报</b>请求体、token、手机号等敏感信息；</li>
 *   <li>{@code url} 就是出错页面的路由（router.onError 会传目标路由）；
 *       浏览器 UA 由后端从请求头读取，不放进 body，避免前端伪造 / 重复传输；</li>
 *   <li>同一 message 1 分钟内只报一次，整体最多 5 条/分钟，避免错误风暴打爆后端；</li>
 *   <li>{@code navigator.sendBeacon} 优先（页面卸载时也能发出），不可用时退化为
 *       {@code fetch keepalive}；</li>
 *   <li>不依赖 axios / request.ts，避免"上报失败再触发上报"的递归；</li>
 *   <li>sendBeacon 用 {@code text/plain} 提交 JSON：{@code application/json} 会触发跨域预检，
 *       而预检在页面卸载阶段并不可靠。</li>
 * </ul>
 */
import { getApiHost } from '@/config/proxy'

/** 后端约定的来源应用标识 */
const APP = 'portal'
/** 网关路径：网关 /auth/** 会去掉 /auth 前缀转发给 auth 服务 */
const ENDPOINT = '/auth/v2/client-errors'
/** 与后端 client_error_log 列宽保持一致（后端仍会再截断一次） */
const MAX_MESSAGE_LENGTH = 500
const MAX_STACK_LENGTH = 4000
const MAX_URL_LENGTH = 255
/** 全局限流：每分钟最多上报 5 条 */
const MAX_PER_MINUTE = 5
/** 去重 / 计数窗口 */
const WINDOW_MS = 60_000

/** reportError 的上下文：只允许调整级别与页面地址，不接收业务数据 */
export interface ReportErrorContext {
  level?: 'error' | 'warn' | 'info'
  url?: string
}

let windowStartedAt = 0
let windowCount = 0
const lastSentAt = new Map<string, number>()

/**
 * 从任意错误值里提取可读 message。
 *
 * @param error 抛出的错误（Error / string / 业务对象）
 * @returns 错误信息
 */
function messageOf(error: unknown): string {
  if (typeof error === 'string') {
    return error
  }
  if (error instanceof Error) {
    return error.message || error.name || 'Unknown error'
  }
  if (error && typeof error === 'object') {
    const candidate = (error as { message?: unknown }).message
    if (typeof candidate === 'string' && candidate.length > 0) {
      return candidate
    }
  }
  return 'Unknown error'
}

/**
 * 从任意错误值里提取堆栈（没有则返回空串）。
 *
 * @param error 抛出的错误
 * @returns 堆栈文本
 */
function stackOf(error: unknown): string {
  if (error instanceof Error && typeof error.stack === 'string') {
    return error.stack
  }
  if (error && typeof error === 'object') {
    const candidate = (error as { stack?: unknown }).stack
    if (typeof candidate === 'string') {
      return candidate
    }
  }
  return ''
}

/**
 * 解析上报用的页面地址，长度由调用方截断。
 *
 * @param context 上报上下文
 * @returns 页面地址
 */
function pageUrlOf(context: ReportErrorContext): string {
  if (typeof context.url === 'string' && context.url.length > 0) {
    return context.url
  }
  return typeof window === 'undefined' ? '' : window.location.href
}

/**
 * 判断本次上报是否在额度内，并记账（同 message 去重 + 每分钟总量限制）。
 *
 * @param message 已截断的错误信息
 * @returns 允许上报时返回 true
 */
function consumeBudget(message: string): boolean {
  const now = Date.now()
  if (now - windowStartedAt >= WINDOW_MS) {
    windowStartedAt = now
    windowCount = 0
  }
  if (windowCount >= MAX_PER_MINUTE) {
    return false
  }
  const last = lastSentAt.get(message)
  if (last !== undefined && now - last < WINDOW_MS) {
    return false
  }
  windowCount += 1
  lastSentAt.set(message, now)
  if (lastSentAt.size > 200) {
    prune(now)
  }
  return true
}

/**
 * 清理过期的去重记录，避免长期运行内存缓慢增长。
 *
 * @param now 当前时间戳
 */
function prune(now: number): void {
  for (const [key, at] of lastSentAt) {
    if (now - at >= WINDOW_MS) {
      lastSentAt.delete(key)
    }
  }
  if (lastSentAt.size > 500) {
    // 极端情况下（大量不同 message）直接清空，宁可多报也不要无限增长
    lastSentAt.clear()
  }
}

/**
 * 按最大长度截断字符串。
 *
 * @param value 原始值
 * @param maxLength 最大长度
 * @returns 截断后的值
 */
function truncate(value: string, maxLength: number): string {
  return value.length <= maxLength ? value : value.slice(0, maxLength)
}

/**
 * 拼接上报地址（兼容 host 自带 `/api` 前缀的部署方式）。
 *
 * @returns 完整上报地址
 */
function endpointOf(): string {
  return `${getApiHost().replace(/\/+$/, '')}${ENDPOINT}`
}

/**
 * 发送上报：sendBeacon 优先，fetch keepalive 兜底；失败静默。
 *
 * @param body JSON 字符串
 */
function send(body: string): void {
  const endpoint = endpointOf()
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      // text/plain 属于 CORS 简单请求，不会触发 OPTIONS 预检
      if (navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) {
        return
      }
    } catch {
      // sendBeacon 不可用（如部分 WebView）：走下面的 fetch
    }
  }
  try {
    void fetch(endpoint, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      // 不携带 Cookie，减少跨域约束；上报内容本身也不依赖登录态
      credentials: 'omit',
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // 上报是旁路能力，自身失败时不再抛出，避免制造二次错误
  }
}

/**
 * 上报一条前端错误。
 *
 * @param error 捕获到的错误（Error / string / 业务响应体）
 * @param context 可选上下文，只用于覆盖级别和页面地址
 */
export function reportError(error: unknown, context: ReportErrorContext = {}): void {
  const message = truncate(messageOf(error).trim() || 'Unknown error', MAX_MESSAGE_LENGTH)
  if (!consumeBudget(message)) {
    return
  }
  send(
    JSON.stringify({
      app: APP,
      level: context.level ?? 'error',
      message,
      stack: truncate(stackOf(error), MAX_STACK_LENGTH),
      url: truncate(pageUrlOf(context), MAX_URL_LENGTH),
    }),
  )
}
