/**
 * 路由组装回归测试。
 *
 * 这里直接导入**真实实现** `buildRouteList`（而不是复刻一份等价代码），
 * 所以以后改动路由顺序会让本测试失败。
 *
 * 注意：`src/router/index.ts` 无法在 vitest 下导入，因为它依赖
 * `virtual:generated-layouts`（虚拟模块，vitest 会报 ERR_INVALID_ARG_VALUE）。
 * 这正是把组装逻辑抽到 `build-routes.ts` 的原因 —— 抽出后既可测又不影响运行时。
 */
import { describe, expect, it } from 'vite-plus/test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes as autoRoutes } from 'vue-router/auto-routes'

import { buildRouteList } from '../router/build-routes'

const allRoutes = buildRouteList(autoRoutes)

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes: allRoutes })
}

describe('路由组装（buildRouteList 真实实现）', () => {
  it("只有一条 path === '/'，且它把 / 重定向到 /main", async () => {
    // 文件式路由自带一条 '/'（来自 src/pages/index.vue 空外壳），必须被过滤掉
    expect(allRoutes.filter((route) => route.path === '/')).toHaveLength(1)

    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/main')
  })

  it('未知路径落到 404 兜底，且兜底排在最后', async () => {
    const last = allRoutes.at(-1)
    expect(last?.path).toBe('/:pathMatch(.*)*')

    const router = makeRouter()
    await router.push('/definitely-not-a-route')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/result/404')
  })

  it('常规页面仍能正常解析（兜底没有吃掉文件式路由）', async () => {
    const router = makeRouter()
    for (const path of [
      '/main',
      '/main/coupon',
      '/classList',
      '/classSearch',
      '/pay/carts',
      '/personal/myClass',
      '/result/404',
    ]) {
      await router.push(path)
      await router.isReady()
      expect(router.currentRoute.value.path).toBe(path)
    }
  })
})
