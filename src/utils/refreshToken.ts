import axios, { AxiosHeaders } from 'axios'

import { AUTH_API_PREFIX } from '@/api/prefix'
import { TOKEN_NAME } from '@/config/global'
import { getApiHost } from '../config/proxy'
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
  const refresh = () => performRefresh(generation)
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

async function performRefresh(generation: number): Promise<boolean> {
  if (generation !== sessionGeneration) return false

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
      return true
    }
  } catch {
    // 调用方根据返回值决定如何恢复会话。
  }

  if (generation === sessionGeneration) sessionStorage.removeItem(TOKEN_NAME)
  return false
}
