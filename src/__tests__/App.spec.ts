import { describe, expect, it } from 'vite-plus/test'

import { mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '../App.vue'

/**
 * App.vue 是应用外壳：`<router-view>` + `<Toast>` + `<ConfirmDialog>`。
 *
 * 原来的测试断言的是 Vite 脚手架遗留文案 "You did it!"，
 * 在 App.vue 被替换成真实外壳后必然失败。这里改成验证真正有意义的契约：
 * 外壳能把当前路由的组件渲染出来，并且 PrimeVue 的服务能正常安装。
 */
describe('App', () => {
  it('挂载后能渲染当前路由的页面内容', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: defineComponent({
            name: 'ProbePage',
            render: () => h('div', { id: 'probe' }, '页面内容'),
          }),
        },
      ],
    })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, {
      global: {
        plugins: [router, PrimeVue, ToastService, ConfirmationService],
      },
    })

    expect(wrapper.find('#probe').exists()).toBe(true)
    expect(wrapper.text()).toContain('页面内容')
  })
})
