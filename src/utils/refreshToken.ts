// oxlint-disable no-unused-vars
import { AUTH_API_PREFIX } from '@/api/prefix'
import axios, { type AxiosResponse } from 'axios'
import proxy from '../config/proxy'

// ========== 环境 / host ==========
type ProxyEnv = keyof typeof proxy
const env = (import.meta.env.MODE || 'development') as ProxyEnv | 'mock'
const host = env === 'mock' ? 'https://mock.boxuegu.com/mock/3359' : proxy[env as ProxyEnv].host

// ========== 工具：延时 ==========
const sleep = (delay: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, delay))

// ========== 刷新 token 状态 ==========
/** 是否有正在进行的刷新请求 */
let isRefresh = false
/** 最近一次刷新结果，用于并发请求共享 */
let success = false

// 后端刷新接口返回结构
interface RefreshTokenResponse {
  code: number
  msg?: string
  data: string // 新的 token
}

/**
 * 尝试刷新 token
 * - 若已有刷新请求在进行中，则等待其完成并返回同一个结果（避免并发重复刷新）
 * - 否则发起刷新请求，成功写入 sessionStorage 并返回 true
 * @returns 刷新是否成功
 */
export async function tryRefreshToken(): Promise<boolean> {
  // 已有刷新在进行，等待它完成，共享结果
  if (isRefresh) {
    while (isRefresh) {
      await sleep(10)
    }
    return success
  }

  isRefresh = true

  try {
    const resp: AxiosResponse<RefreshTokenResponse> = await axios.get(
      `${host}/${AUTH_API_PREFIX}/accounts/refresh`,
      { withCredentials: true },
    )

    if (resp.status === 200 && resp.data.code === 200) {
      sessionStorage.setItem('token', resp.data.data)
      success = true
    } else {
      sessionStorage.removeItem('token')
      success = false
    }
  } catch (err) {
    // 网络异常 / 请求失败，也视为刷新失败
    sessionStorage.removeItem('token')
    success = false
  } finally {
    isRefresh = false
  }

  return success
}
