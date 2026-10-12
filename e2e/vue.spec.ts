import { expect, test } from '@playwright/test'

/**
 * 端到端冒烟测试。
 *
 * ⚠️ 这里原本是 `create-vue` 的脚手架测试，断言「`h1` 的文字是 `You did it!`」——
 * 那个文案属于脚手架自带的欢迎页，本项目根本没有，所以它**只要跑就一定失败**。
 * 正因为如此，之前的 CI 一直没敢接 e2e。现在换成对真实页面的断言，才接进流水线。
 *
 * 设计原则：**只断言"站点活着"这件事**，不去断言依赖后端数据的内容。
 *   - e2e 跑在 CI 里，没有后端、没有 Nacos，任何"列表里有 N 条数据"的断言都会假红；
 *   - 真正该由 e2e 守住的是「构建产物能起来、路由能解析、SEO 标题能写上」，
 *     业务数据的正确性交给单测与联调。
 */

test('首页能打开并渲染出应用外壳', async ({ page }) => {
  await page.goto('/')

  // #app 是 index.html 里的挂载点：它可见 = Vue 挂载成功、入口没抛异常
  await expect(page.locator('#app')).toBeVisible()

  // 标题由 index.html 的静态兜底 + unhead（usePageSeo）设置，
  // 无论走哪条路径都该包含站点名 —— 这条同时守住了"静态 SEO 兜底没被删掉"
  await expect(page).toHaveTitle(/天机学堂/)
})

test('未知路径会落到 404 页而不是白屏', async ({ page }) => {
  // 路由表末尾有 catchAll 重定向到 /result/404（见 src/router/build-routes.ts）
  await page.goto('/this-path-definitely-does-not-exist')

  // 404 页用 usePageSeo 把标题设成"页面不存在"
  await expect(page).toHaveTitle(/页面不存在/)
  // 兜底：页面上必须有可见内容（防止"路由匹配上了但组件没渲染"）
  await expect(page.locator('#app')).toBeVisible()
})
