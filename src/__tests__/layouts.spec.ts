import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import { describe, expect, it } from 'vite-plus/test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h } from 'vue'

import Layout from '../layouts/index.vue'
import { i18n } from '../locales'

/**
 * 全局布局的回归测试。
 *
 * 背景：项目原先把布局文件放在 `src/pages/layouts/index.vue`，
 * 但 `vite.config.ts` 里 `Layouts({ layoutsDirs: 'src/layouts' })` 指向一个**不存在**的目录。
 * `vite-plugin-vue-layouts` 会 glob 那个目录，结果 layouts 集合是空的，
 * `setupLayouts` 给每条路由注入的 `component` 都是 `undefined` ——
 * **全站 Header/Footer 都不渲染**，而且不报任何错，构建照样成功。
 *
 * 这个测试守住两件事：
 *   1. 配置里声明的布局目录与默认布局文件**真实存在**；
 *   2. 布局组件确实渲染出了 Header 与 Footer。
 */

const PROJECT_ROOT = resolve(import.meta.dirname, '../..')

/** 从 vite.config.ts 里取出 Layouts 插件的配置 */
function readLayoutsConfig(): { layoutsDirs: string; defaultLayout: string } {
  const source = readFileSync(join(PROJECT_ROOT, 'vite.config.ts'), 'utf-8')

  const dirs = /layoutsDirs:\s*'([^']+)'/.exec(source)?.[1]
  const layout = /defaultLayout:\s*'([^']+)'/.exec(source)?.[1]

  if (!dirs || !layout) {
    throw new Error('vite.config.ts 里没找到 Layouts({ layoutsDirs, defaultLayout }) 配置')
  }
  return { layoutsDirs: dirs, defaultLayout: layout }
}

describe('全局布局', () => {
  it('vite.config.ts 声明的布局目录与默认布局文件真实存在', () => {
    const { layoutsDirs, defaultLayout } = readLayoutsConfig()

    const dir = join(PROJECT_ROOT, layoutsDirs)
    const file = join(dir, `${defaultLayout}.vue`)

    // 目录不存在时 vite-plugin-vue-layouts 会静默生成空布局集合，
    // 导致全站 Header/Footer 不渲染（不报错、构建也成功）—— 所以这里必须守住。
    // 断言一个对象而不是给 expect 传第二个参数（lint 规则 vitest/valid-expect 只允许 1 个参数），
    // 失败时 diff 会把路径一起打出来。
    expect({
      layoutsDirs,
      dirExists: existsSync(dir),
      defaultLayout,
      fileExists: existsSync(file),
    }).toEqual({
      layoutsDirs,
      dirExists: true,
      defaultLayout,
      fileExists: true,
    })
  })

  it('布局组件渲染出 Header 与 Footer', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: defineComponent({ name: 'Probe', render: () => h('div', { id: 'probe' }) }),
        },
      ],
    })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(Layout, {
      global: {
        // i18n 是必需的：Header / Footer 用 `useI18n()` 取文案，
        // 不装这个插件会直接抛 "Need to install with app.use()"。
        plugins: [router, createPinia(), i18n, PrimeVue, ToastService, ConfirmationService],
      },
    })

    // Header 有 <header> 语义标签，Footer 有 <footer>
    expect(wrapper.find('header').exists()).toBe(true)
    expect(wrapper.find('footer').exists()).toBe(true)
    // 布局必须把子路由渲染出来
    expect(wrapper.find('#probe').exists()).toBe(true)
  })
})
