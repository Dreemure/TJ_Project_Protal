import axios, { AxiosHeaders } from 'axios'

import { AUTH_API_PREFIX } from '@/api/prefix'
import { TOKEN_NAME } from '@/config/global'
import { getApiHost } from '../config/proxy'
import { broadcastToken } from './session-sync'
import { applyDpopProof } from './sign'

const host = getApiHost()

interface RefreshTokenResponse {
  code: number
  data: string
}

let refreshPromise: Promise<boolean> | null = null
let sessionGeneration = 0

/** 同标签页共享请求，跨标签页串行消费同一个刷新 Cookie。 */
export function tryRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise

  const generation = sessionGeneration
  // 进入锁之前先记下本标签页的旧 token：拿到锁后如果它变了，
  // 说明别的标签页已经刷新过，直接复用，别拿已被轮换的 Cookie 再刷一次。
  const tokenBefore = sessionStorage.getItem(TOKEN_NAME)
  const refresh = () => performRefresh(generation, tokenBefore)
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  const pending = (locks ? locks.request('portal-session-refresh', refresh) : refresh()).finally(
    () => {
      if (refreshPromise === pending) refreshPromise = null
    },
  )
  refreshPromise = pending
  return pending
}

/** 忽略退出前发出的刷新请求，即使响应在退出后才到达。 */
export function invalidateTokenRefresh(): void {
  sessionGeneration++
  refreshPromise = null
}

async function performRefresh(generation: number, tokenBefore: string | null): Promise<boolean> {
  if (generation !== sessionGeneration) return false

  // 等锁期间别的标签页可能已经刷新成功并广播了新 token：直接复用，
  // 否则会拿已经被轮换（消费）掉的 refresh Cookie 再刷一次，导致误登出。
  const tokenNow = sessionStorage.getItem(TOKEN_NAME)
  if (tokenNow && tokenNow !== tokenBefore) return true

  try {
    const refreshUrl = `${host}${AUTH_API_PREFIX}/v2/accounts/refresh`
    const refreshHeaders = new AxiosHeaders()
    // refresh 请求不带 ath：此时 access token 已过期或即将过期
    await applyDpopProof({
      method: 'POST',
      baseURL: host,
      url: refreshUrl,
      headers: refreshHeaders,
    })
    const { data } = await axios.post<RefreshTokenResponse>(refreshUrl, undefined, {
      withCredentials: true,
      timeout: 5000,
      headers: refreshHeaders,
    })
    if (generation !== sessionGeneration) return false
    if (data?.code === 200 && data.data) {
      sessionStorage.setItem(TOKEN_NAME, data.data)
      // 通知其它标签页换 token：它们手里很可能还是旧 token
      broadcastToken(data.data)
      return true
    }
  } catch {
    // 调用方根据返回值决定如何恢复会话。
  }

  if (generation === sessionGeneration) {
    sessionStorage.removeItem(TOKEN_NAME)
    // 不在这里广播 logout：刷新失败可能是瞬时网络问题，
    // 由调用方（401 弹窗 / 路由守卫）决定是否真正登出，避免误伤其它标签页。
  }
  return false
}
