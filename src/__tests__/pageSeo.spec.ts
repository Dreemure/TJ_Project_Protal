/**
 * 路由级 SEO 回归测试。
 *
 * 这组测试直接挂载**真实的页面组件**，断言它们最终写进 document.head 的内容，
 * 用来守住本轮修复中最容易回归的一类缺陷：canonical 与本页真实路由不一致。
 *
 * 期望值以 `typed-router.d.ts` 的真实路由表为准，改路由时这里必须同步。
 */
import { createHead } from '@unhead/vue/client'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import { describe, expect, it } from 'vite-plus/test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h, nextTick, type Component } from 'vue'

import { i18n } from '../locales'

/** 真实路由表片段：只需覆盖被挂载页面用到的路径与查询参数 */
const ROUTES = [
  '/',
  '/main',
  '/main/coupon',
  '/classList',
  '/classSearch',
  '/classDetails',
  '/learning',
  '/login',
  '/ask',
  '/ask/askDetails',
  '/pay/carts',
  '/pay/settlement',
  '/pay/payment',
  '/pay/success',
  '/result/404',
  '/result/success',
  '/personal/myClass',
].map((path) => ({
  path,
  component: defineComponent({ render: () => h('div') }),
}))

async function flushHead(head: { render: () => unknown }) {
  await nextTick()
  head.render()
  await new Promise((resolve) => setTimeout(resolve, 20))
}

/** 挂载一个真实页面组件，并返回它写入 head 的结果 */
async function mountPage(page: Component, initialPath = '/') {
  document.head.innerHTML = ''
  const head = createHead()
  const router = createRouter({ history: createMemoryHistory(), routes: ROUTES })
  await router.push(initialPath)
  await router.isReady()

  // 页面已经是真实实现，会用到 pinia store（用户态 / dataCache / language）
  // 与 PrimeVue 组件（InputText 等），不装插件会抛 "no active Pinia" /
  // "Cannot read properties of undefined (reading 'config')"。
  // i18n 同样必需：页面文案走 `useI18n()`，不装会抛
  // "SyntaxError: Need to install with `app.use` function"（与 layouts.spec.ts 同理）。
  const wrapper = mount(page, {
    global: {
      plugins: [head, router, createPinia(), i18n, PrimeVue, ToastService, ConfirmationService],
    },
  })
  await flushHead(head)

  return {
    wrapper,
    title: () => document.head.querySelector('title')?.textContent ?? undefined,
    meta: (key: string) =>
      document.head
        .querySelector(`meta[name="${key}"], meta[property="${key}"]`)
        ?.getAttribute('content') ?? undefined,
    canonical: () =>
      document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? undefined,
    jsonLdTypes: () =>
      [...document.head.querySelectorAll('script[type="application/ld+json"]')].map(
        (node) => JSON.parse(node.textContent || 'null')?.['@type'],
      ),
  }
}

interface PageCase {
  name: string
  /** 期望的 canonical 路径 */
  canonical: string
  robots: string
  load: () => Promise<{ default: Component }>
}

/** 有 canonical 的页面 */
const CASES_WITH_CANONICAL: PageCase[] = [
  {
    name: 'classList（/classList，可收录）',
    canonical: '/classList',
    robots: 'index, follow',
    load: () => import('../pages/classList/index.vue'),
  },
  {
    name: 'main/coupon（/main/coupon，可收录）',
    canonical: '/main/coupon',
    robots: 'index, follow',
    load: () => import('../pages/main/coupon.vue'),
  },
  {
    name: 'classSearch（/classSearch，noindex 但 follow）',
    canonical: '/classSearch',
    robots: 'noindex, follow',
    load: () => import('../pages/classSearch/index.vue'),
  },
  {
    name: 'personal/myClass（受保护）',
    canonical: '/personal/myClass',
    robots: 'noindex, nofollow, noarchive',
    load: () => import('../pages/personal/myClass.vue'),
  },
  {
    name: 'pay/settlement（受保护）',
    canonical: '/pay/settlement',
    robots: 'noindex, nofollow, noarchive',
    load: () => import('../pages/pay/settlement.vue'),
  },
]

/**
 * 不应输出 canonical 的页面。
 * 单独一张表是为了避免在测试里写条件分支断言
 * （lint 规则 vitest/no-conditional-expect 会拦）。
 */
const CASES_WITHOUT_CANONICAL: Omit<PageCase, 'canonical'>[] = [
  {
    name: 'login（受保护，无 canonical）',
    robots: 'noindex, nofollow, noarchive',
    load: () => import('../pages/login/index.vue'),
  },
  {
    name: 'result/404（受保护，无 canonical）',
    robots: 'noindex, nofollow, noarchive',
    load: () => import('../pages/result/404.vue'),
  },
]

/** 把路径转义后拼成「以该路径结尾」的正则 */
const endsWith = (path: string): RegExp =>
  new RegExp(`${path.replace(/[/\\^$*+?.()|[\]{}]/g, '\\$&')}$`)

describe('页面级 SEO（真实页面组件）', () => {
  for (const pageCase of CASES_WITH_CANONICAL) {
    it(`${pageCase.name} 输出正确的 canonical 与 robots`, async () => {
      const { default: page } = await pageCase.load()
      const probe = await mountPage(page)

      const canonical = probe.canonical()
      expect(canonical).toMatch(endsWith(pageCase.canonical))
      // og:url 必须与 canonical 一致，避免社交分享指向别的地址
      expect(probe.meta('og:url')).toBe(canonical)

      expect(probe.meta('robots')).toBe(pageCase.robots)
      expect(probe.title()).toBeTruthy()
      expect(probe.meta('description')).toBeTruthy()
      expect(probe.meta('og:title')).toBeTruthy()
    })
  }

  for (const pageCase of CASES_WITHOUT_CANONICAL) {
    it(`${pageCase.name} 不输出 canonical 但 robots 正确`, async () => {
      const { default: page } = await pageCase.load()
      const probe = await mountPage(page)

      expect(probe.canonical()).toBeUndefined()
      expect(probe.meta('og:url')).toBeUndefined()
      expect(probe.meta('robots')).toBe(pageCase.robots)
      expect(probe.title()).toBeTruthy()
    })
  }

  it('课程列表页输出 ItemList 结构化数据', async () => {
    const { default: page } = await import('../pages/classList/index.vue')
    const probe = await mountPage(page)
    expect(probe.jsonLdTypes()).toContain('ItemList')
  })

  it('受保护页面不渲染 googlebot 的非法值（只允许 noarchive）', async () => {
    const { default: page } = await import('../pages/personal/myClass.vue')
    const probe = await mountPage(page)
    expect(probe.meta('googlebot')).toBe('noarchive')
  })

  it('可收录页面不输出 googlebot 标签', async () => {
    const { default: page } = await import('../pages/classList/index.vue')
    const probe = await mountPage(page)
    expect(probe.meta('googlebot')).toBeUndefined()
  })
})
