/**
 * 路由表组装（纯函数，可单测）。
 *
 * 为什么单独抽出来：
 *   `src/router/index.ts` 需要 `virtual:generated-layouts` 提供的 `setupLayouts`，
 *   而该虚拟模块在 vitest 下无法解析（`ERR_INVALID_ARG_VALUE`）。
 *   如果把组装逻辑写在 index.ts 里，测试就只能「复刻」一份等价代码 ——
 *   那样改了真实实现测试也不会失败，等于没有保护。
 *   所以把顺序逻辑放在这个不依赖虚拟模块的文件里，让测试直接断言真实实现。
 */
import type { RouteRecordRaw } from 'vue-router'

/** 将根路径统一重定向到 Portal 首页。 */
const homeRedirect: RouteRecordRaw = {
  path: '/',
  redirect: '/main',
}

/** 兜底路由必须放在**最后**，否则会把所有文件式路由吃掉 */
const catchAllRedirect: RouteRecordRaw = {
  path: '/:pathMatch(.*)*', // 匹配任何非已知路由
  name: '404Page',
  redirect: '/result/404',
}

/**
 * 组装最终路由表（尚未经 `setupLayouts` 包装）。
 *
 * 顺序：首页重定向 → 文件式路由（去掉自动生成的 `/`）→ 兜底。
 *
 * @param autoRoutes `vue-router/auto-routes` 导出的文件式路由
 */
export function buildRouteList(autoRoutes: readonly RouteRecordRaw[]): RouteRecordRaw[] {
  return [homeRedirect, ...getPageRoutes(autoRoutes), catchAllRedirect]
}

/** 过滤根路径，避免文件式路由覆盖显式首页重定向。 */
export function getPageRoutes(autoRoutes: readonly RouteRecordRaw[]): RouteRecordRaw[] {
  return autoRoutes.filter((route) => route.path !== '/')
}
