import { TOKEN_NAME } from '@/config/global'
import type { UserInfo as ApiUserInfo } from '@/api/user'
import { invalidateTokenRefresh, tryRefreshToken } from '@/utils/refreshToken'
import { broadcastLogout, broadcastToken } from '@/utils/session-sync'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 用户信息。
 *
 * 直接对齐 `@/api/user` 的 `UserInfo`（= 后端 `UserDetailVO`），
 * 避免两处字段定义各自漂移。
 *
 * ⚠️ 字段名是 **`name` / `icon` / `cellPhone`** ——
 * 老项目前端用的是 `nickname` / `avatar` / `phone`，但后端 `UserDetailVO` 里没有这几个字段，
 * 照着老名字取值只会拿到 undefined（这是上一轮迁移里踩过的坑）。
 *
 * 用 `Partial` 是因为初始状态是空对象，登录前这些字段都不存在。
 */
type UserInfo = Partial<ApiUserInfo>

// 工厂函数：每次返回新对象，避免共享引用被污染
const createInitUserInfo = (): UserInfo => ({})

export const useUserStore = defineStore(
  'user',
  () => {
    // HTTP、流式请求和签名共用 TOKEN_NAME；Pinia 同时持久化界面状态。
    const token = ref<string>(sessionStorage.getItem(TOKEN_NAME) || '')
    const userInfo = ref<UserInfo>(
      JSON.parse(sessionStorage.getItem('userInfo') || 'null') || createInitUserInfo(),
    )

    /**
     * 记录用户 token。
     *
     * @param newToken 新 token；空串表示清除
     * @param options.broadcast 是否广播给其它标签页。
     *        **收到远端事件后的回写必须传 false**，否则会 A → B → A 无限转发。
     */
    const setToken = (newToken: string, options: { broadcast?: boolean } = {}) => {
      const { broadcast = true } = options
      token.value = newToken
      if (newToken) sessionStorage.setItem(TOKEN_NAME, newToken)
      else sessionStorage.removeItem(TOKEN_NAME)

      if (!broadcast) return
      // 主动登录 / 主动清空 token 才广播；远端回写走 applyRemote*
      if (newToken) broadcastToken(newToken)
      else broadcastLogout()
    }

    // 记录登录时获取的用户信息
    const setUserInfo = (info: UserInfo) => {
      userInfo.value = info
    }

    // 退出登录
    const logout = () => {
      invalidateTokenRefresh()
      setToken('', { broadcast: false })
      userInfo.value = createInitUserInfo()
      broadcastLogout()
    }

    // 只清 token（保留用户信息由调用方决定；这里同样通知其它标签页）
    const removeToken = () => {
      invalidateTokenRefresh()
      setToken('')
    }

    // store 内部判断是否已登录
    const isLogin = (): boolean => token.value !== ''

    // 未登录时尝试刷新 token
    const ensureLogin = async (): Promise<boolean> => {
      if (isLogin()) return true
      if (!(await tryRefreshToken())) return false
      // 刷新成功时 refreshToken 已经广播过新 token，这里只静默落本地，避免重复广播
      applyRemoteToken(sessionStorage.getItem(TOKEN_NAME) ?? '')
      return isLogin()
    }

    /**
     * 应用其它标签页广播来的新 token（静默，不再向外广播）。
     *
     * @param newToken 新 token
     */
    const applyRemoteToken = (newToken: string) => {
      setToken(newToken, { broadcast: false })
    }

    /**
     * 应用其它标签页广播来的退出登录（静默清理本地会话）。
     */
    const applyRemoteLogout = () => {
      invalidateTokenRefresh()
      setToken('', { broadcast: false })
      userInfo.value = createInitUserInfo()
    }

    return {
      // state
      token,
      userInfo,

      // actions
      setToken,
      setUserInfo,
      logout,
      removeToken,
      isLogin,
      ensureLogin,
      applyRemoteToken,
      applyRemoteLogout,
    }
  },
  {
    persist: {
      // 存入 sessionStorage（关闭标签页即失效）；不写则默认 localStorage
      storage: sessionStorage,
      // 只持久化这两个字段，其余字段刷新后回默认值
      // 注意：pinia-plugin-persistedstate v4 把 v3 的 `paths` 改名为 `pick`
      pick: ['token', 'userInfo'],
    },
  },
)

// 在组件外获取 user store 实例
export function getUserStore() {
  return useUserStore()
}
