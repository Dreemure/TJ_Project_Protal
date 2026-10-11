import { setupLayouts } from 'virtual:generated-layouts'
import { createRouter, createWebHistory } from 'vue-router'
import { routes as autoRoutes, handleHotUpdate } from 'vue-router/auto-routes'

import { buildRouteList, getPageRoutes } from './build-routes'

// 关于单层路由，meta 中设置 { single: true } 即可为单层路由，{ hidden: true } 即可在侧边栏隐藏该路由

// 文件式路由的页面列表（不含首页重定向与兜底）。
// 供 src/stores/permission.ts 做基于角色的路由过滤，沿用老项目的同名导出。
export const asyncRouterList = getPageRoutes(autoRoutes)

// 路由组装逻辑在 ./build-routes（纯函数，便于单测）：
// 首页重定向 → 文件式路由（去掉自动生成的 '/'）→ 兜底。
// 必须用 setupLayouts 包裹路由。
export const allRoutes = setupLayouts(buildRouteList(autoRoutes))

const router = createRouter({
  history: createWebHistory(),
  routes: allRoutes,
  // 控制VUE路由翻页后是否滚页
  scrollBehavior(to, from, savedPosition) {
    // 浏览器前进/后退时，恢复上次的滚动位置
    if (savedPosition) {
      return savedPosition
    }
    // 带锚点，滚到锚点
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' }
    }
    // 普通切换，回顶部
    return { top: 0, behavior: 'smooth' }
  },
})

// 这将在运行时更新路由而无需重新加载页面
if (import.meta.hot) {
  handleHotUpdate(router)
}

export default router
