/**
 * 路由守卫（迁移自 tj-protal/src/permission.js）。
 *
 * 老项目的守卫做了两件事，这里保持同样的语义：
 *   1. 已登录用户访问 `/login` 时先退出登录再放行（换账号登录的场景）；
 *   2. 路由切换期间显示顶部进度条。
 *
 * 老项目里那套「按角色过滤路由」的逻辑整体是注释掉的（学成项目允许匿名浏览），
 * 因此这里也不做登录拦截——各业务外壳（`src/pages/pay.vue` 等）自己按需校验。
 */
import { userLogout } from '@/api/user'
import router from '@/router'
import { useUserStore } from '@/stores/user'
import { progress } from '@/utils/progress'

router.beforeEach(async (to) => {
  progress.start()

  // 守卫执行时 pinia 已由 main.ts 安装，可以安全取 store
  const userStore = useUserStore()
  if (to.path === '/login' && userStore.isLogin()) {
    await userLogout().catch(() => undefined)
    userStore.logout()
  }

  return true
})

router.afterEach(() => {
  progress.done()
})

// 导航出错时也要收尾，否则进度条会一直停在 90%
router.onError(() => {
  progress.done()
})
