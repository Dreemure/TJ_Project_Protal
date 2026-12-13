import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { TOKEN_NAME } from '@/config/global'
import { getUserStore } from '@/stores/user'
import { getApiHost } from '../config/proxy'
import { tryRefreshToken } from './refreshToken'
import { applyDpopProof } from './sign'
import { getToast, getConfirm } from './primevue-feedback'
import { reportError } from './report-error'

/**
 * 跳转登录页。
 *
 * 这里**必须**用动态 import：`@/router` 依赖 `virtual:generated-layouts` 这类虚拟模块，
 * 如果静态 import，整个 api 层（所有 `@/api/*`）都会被拖着依赖路由，
 * 于是任何只想引用接口的单元测试都会因为虚拟模块无法解析而直接崩。
 * 只有真的触发登录失效时才去加载路由，静态依赖链就断开了。
 */
async function goLogin(): Promise<void> {
  const { default: router } = await import('@/router')
  await router.push('/login')
}

// ========== 环境 / host ==========
// 走 getApiHost() 而不是 `proxy[env].host`：后者在生产构建（MODE=production）下
// 会因为键名对不上而返回 undefined，**在模块求值阶段就抛异常**，整个应用白屏。
// getApiHost() 不认识当前 MODE 时会回退到 development 并打警告（mock 模式也已收口在里面）。
// 细节见 src/config/proxy.ts 的文件头注释。
const host = getApiHost()

// ========== 业务状态码 ==========
const CODE = {
  LOGIN_TIMEOUT: 1000,
  REQUEST_SUCCESS: 200,
  REQUEST_FOBID: 1001,
} as const

// 后端统一返回结构与解包函数已挪到 `@/api/types`（纯声明，不依赖 axios / router），
// 这里 re-export 保持老的 import 路径继续可用。
export type { ApiResponse } from '@/api/types'
export { unwrapData } from '@/api/types'

// 登录异常弹窗开关
let isLogin = true

interface SessionRequestConfig extends InternalAxiosRequestConfig {
  sessionRetried?: boolean
}

// ========== 创建实例 ==========
const instance: AxiosInstance = axios.create({
  baseURL: host,
  timeout: 5000,
  // 必须带上 Cookie：后端把 refresh token 写在 HttpOnly Cookie 里
  // （见 TJ_Project_Api/docs/authentication.md「refresh token 写入 HttpOnly Cookie」），
  // 关掉 withCredentials 的话刷新接口拿不到 Cookie，token 一过期就只能重新登录。
  // 网关 CORS 已开 allow-credentials: true，允许携带凭据。
  withCredentials: true,
})

// ========== 请求拦截器 ==========
instance.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const TOKEN = sessionStorage.getItem(TOKEN_NAME)
    config.headers.set('Content-Type', 'application/json')
    if (TOKEN) {
      config.headers.set('authorization', TOKEN)
    }
    // DPoP 请求证明：失败时内部已降级为「不带 DPoP 头发出」，不会打断业务请求
    await applyDpopProof(config)
    return config
  },
  (error: AxiosError) => Promise.reject(error),
)

// ========== 刷新 token 逻辑 ==========
async function refreshToken(err: AxiosError): Promise<unknown> {
  const config = err.config as SessionRequestConfig | undefined
  if (config && !config.sessionRetried && (await tryRefreshToken())) {
    // tryRefreshToken 内部已经把新 token 广播给其它标签页，这里只静默落本地
    getUserStore().setToken(sessionStorage.getItem(TOKEN_NAME) ?? '', { broadcast: false })
    config.sessionRetried = true
    return instance(config)
  }

  // 走到这里说明 refresh 也失败了：这是真实的会话失效（而不是一次可静默续期的 401），
  // 上报一次再弹登录框。后续请求的 401 会因 isLogin=false 不再重复上报。
  if (isLogin) {
    if (shouldReportError(err)) reportError(err)
    alertLoginMessage()
  }
  return Promise.reject(err)
}

// ========== 登录超时弹窗 ==========
function alertLoginMessage(): void {
  isLogin = false
  getUserStore().logout()

  const confirm = getConfirm()
  confirm?.require({
    message: '您的账号登录超时或在其他机器登录，请重新登录或更换账号登录！',
    header: '登录超时',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '重新登录',
    rejectLabel: '继续浏览',
    accept: () => {
      void goLogin()
    },
    // 用 location.reload 而不是 router.go(0)：这里不需要路由实例
    reject: () => window.location.reload(),
  })
}

// ========== 响应拦截器 ==========
/**
 * 判断接口错误是否需要上报。
 *
 * <p>取消的请求（路由切换、重复提交）是预期行为，上报只会制造噪音；
 * 上报接口自身（`/client-errors`）失败更不能再报，否则会递归。</p>
 *
 * @param err axios 错误
 * @returns 需要上报时返回 true
 */
function shouldReportError(err: AxiosError): boolean {
  if (axios.isCancel(err) || err.code === 'ERR_CANCELED') {
    return false
  }
  return !err.config?.url?.includes('/client-errors')
}

instance.interceptors.response.use(
  async (response) => {
    const { code, msg } = response.data

    // 1. 业务成功，直接返回 data
    if (code === CODE.REQUEST_SUCCESS) {
      if (response.config.url?.endsWith('/v2/accounts/login')) isLogin = true
      return response.data
    }

    // 2. 未登录（401）
    if (code === 401 && isLogin) {
      isLogin = false
      alertLoginMessage()
    } else {
      // 3. 其它错误码，统一 toast 提示
      const toast = getToast()
      toast?.add({
        severity: 'error',
        summary: '请求失败',
        detail: msg ?? `错误码：${code}`,
        life: 3000,
      })
      // 非 401 的业务错误上报到 tj-auth；401 是登录态问题，属于预期内，不报
      if (code !== 401) {
        reportError(msg ?? `错误码：${code}`)
      }
    }

    return response.data
  },
  async (err: AxiosError) => {
    if (err.response?.status === 401 && isLogin) {
      return refreshToken(err)
    }

    // 非 401 的接口错误（含 429/网络错误）上报；取消的请求和上报接口自身除外。
    // 401 已在 refreshToken() 里按「刷新失败」上报一次，这里跳过，避免会话失效后
    // 每个并发请求都各报一条。
    if (err.response?.status !== 401 && shouldReportError(err)) {
      reportError(err)
    }

    // 限流：优先展示 Retry-After 的秒数
    if (err.response?.status === 429) {
      const raw = (err.response?.headers as Record<string, unknown> | undefined)?.['retry-after']
      const seconds = Number(raw)
      const toast = getToast()
      toast?.add({
        severity: 'warn',
        summary: '操作过于频繁',
        detail:
          Number.isFinite(seconds) && seconds > 0
            ? `请 ${Math.ceil(seconds)} 秒后再试`
            : '请稍后再试',
        life: 3000,
      })
      return Promise.reject(err)
    }

    // 网络层错误也提示一下
    const toast = getToast()
    toast?.add({
      severity: 'error',
      summary: '网络异常',
      detail: err.message ?? '请求失败，请稍后重试',
      life: 3000,
    })

    return Promise.reject(err)
  },
)

export default instance
