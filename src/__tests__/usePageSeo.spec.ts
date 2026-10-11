import { createHead } from '@unhead/vue/client'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'

import { usePageSeo } from '../composables/usePageSeo'

/** 等待 unhead 的防抖 DOM 渲染落盘 */
async function flushHead(head: { render: () => unknown }) {
  await nextTick()
  head.render()
  await new Promise((resolve) => setTimeout(resolve, 20))
}

async function mountWithHead(setup: () => void) {
  document.head.innerHTML = ''
  const head = createHead()
  const wrapper = mount(defineComponent({ setup, render: () => h('div') }), {
    global: { plugins: [head] },
  })
  await flushHead(head)

  const meta = (key: string) =>
    document.head
      .querySelector(`meta[name="${key}"], meta[property="${key}"]`)
      ?.getAttribute('content') ?? undefined

  return {
    head,
    wrapper,
    meta,
    link: (rel: string) =>
      document.head.querySelector(`link[rel="${rel}"]`)?.getAttribute('href') ?? undefined,
    jsonLd: () =>
      [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((node) =>
        JSON.parse(node.textContent || 'null'),
      ),
    title: () => document.head.querySelector('title')?.textContent ?? undefined,
  }
}

describe('usePageSeo 运行时输出', () => {
  it('静态配置能生成 title/description/canonical/og/twitter', async () => {
    const probe = await mountWithHead(() => {
      usePageSeo({
        title: '全部课程',
        description: '这是课程列表页的描述。',
        canonicalPath: '/classList',
      })
    })

    expect(probe.title()).toBe('全部课程 - 天机学堂 | 黑马程序员旗下IT职业教育')
    expect(probe.meta('description')).toBe('这是课程列表页的描述。')
    expect(String(probe.meta('robots'))).toContain('index')
    expect(probe.meta('og:title')).toBe('全部课程')
    expect(probe.meta('og:site_name')).toBe('天机学堂')
    expect(probe.meta('twitter:card')).toBe('summary_large_image')
    expect(String(probe.link('canonical'))).toMatch(/\/classList$/)
    expect(String(probe.meta('og:url'))).toMatch(/\/classList$/)
  })

  it('titleTemplate 可覆盖默认标题模板（首页品牌在前 / 课程问答后缀）', async () => {
    const homepage = await mountWithHead(() => {
      usePageSeo({
        title: '天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌',
        titleTemplate: '%s',
        canonicalPath: '/main',
      })
    })
    expect(homepage.title()).toBe('天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌')

    const course = await mountWithHead(() => {
      usePageSeo({
        title: 'Java零基础入门',
        titleTemplate: '%s - 天机学堂课程 | 黑马程序员旗下IT职业教育',
        canonicalPath: '/classDetails',
      })
    })
    expect(course.title()).toBe('Java零基础入门 - 天机学堂课程 | 黑马程序员旗下IT职业教育')
  })

  it('受保护页面输出 noindex, nofollow, noarchive', async () => {
    const probe = await mountWithHead(() => {
      usePageSeo({
        title: '我的课程',
        canonicalPath: '/personal/myClass',
        indexing: 'protected',
      })
    })
    expect(probe.meta('robots')).toBe('noindex, nofollow, noarchive')
    // googlebot 只接受 Google 列举的单值指令，noindex/nofollow 在其类型里是非法的
    expect(probe.meta('googlebot')).toBe('noarchive')
  })

  it('可索引页面不输出 googlebot 标签', async () => {
    const probe = await mountWithHead(() => {
      usePageSeo({ title: '首页', canonicalPath: '/' })
    })
    expect(probe.meta('robots')).toBe('index, follow')
    expect(probe.meta('googlebot')).toBeUndefined()
  })

  it('dynamic 索引策略随数据变化', async () => {
    const ready = ref(false)
    const probe = await mountWithHead(() => {
      usePageSeo(() => ({
        title: '课程详情',
        canonicalPath: '/classDetails/1',
        indexing: 'dynamic',
        dynamicIndex: ready.value,
      }))
    })
    expect(probe.meta('robots')).toBe('noindex, follow')

    ready.value = true
    await flushHead(probe.head)
    expect(probe.meta('robots')).toBe('index, follow')
  })

  it('canonical 为 null 时不输出 link，但仍输出其它 tag', async () => {
    const probe = await mountWithHead(() => {
      usePageSeo({ title: '页面不存在', canonicalPath: null, indexing: 'protected' })
    })
    expect(probe.link('canonical')).toBeUndefined()
    expect(probe.meta('og:url')).toBeUndefined()
    expect(probe.meta('robots')).toBe('noindex, nofollow, noarchive')
  })

  it('JSON-LD 能正确序列化', async () => {
    const probe = await mountWithHead(() => {
      usePageSeo({
        title: '首页',
        canonicalPath: '/',
        jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: '天机学堂' }],
      })
    })
    const blocks = probe.jsonLd()
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toMatchObject({ '@type': 'WebSite', name: '天机学堂' })
  })
})
