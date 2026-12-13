import { createHead } from '@unhead/vue/client'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { useLanguageStore } from './stores/language'
import { useUserStore } from './stores/user'

import Aura from '@primeuix/themes/aura'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import 'virtual:uno.css'
import './assets/scss/base.scss'
// PrimeVue 图标字体：Header / 确认框等处用的 `pi pi-*` 类依赖它，
// 不引入的话这些图标会渲染成空白（primeicons 是 PrimeVue 的配套图标包）。
import 'primeicons/primeicons.css'
// 图标字体（老项目 src/style/font_style/iconfont.* 迁移而来）
import './assets/iconfont/iconfont.css'
// dayjs 的语言包：`dayjs.locale()` 切换前必须先 import，否则会静默回退到英文
import 'dayjs/locale/en'
import 'dayjs/locale/zh-cn'
import { getPrimeVueLocale, i18n, onLocaleChange } from './locales'
import { getToast, setFeedbackServices } from './utils/primevue-feedback'
import { reportError } from './utils/report-error'
import { initSessionSync } from './utils/session-sync'
// 路由守卫（顶部进度条 + 登录页退出逻辑），必须在 router 之后引入
import './permission'

const app = createApp(App)

// dayjs 配置：duration 插件用于「剩余 xx 天 xx 时」这类时长格式化
dayjs.extend(duration)

app.use(PrimeVue, {
  theme: {
    preset: Aura,
  },
  // PrimeVue 自带的一批小字（分页器 Previous/Next、对话框关闭、确认框 Yes/No…）
  // **不受 vue-i18n 控制**，必须单独传，否则中文界面里会混进英文（见 locales/index.ts 的说明）。
  locale: getPrimeVueLocale('zh-CN'),
  license:
    'eyJpZCI6IjE2OWYyNGUxLWQ2MDMtNDAxMC05MzYyLThmZGI1NWU1NWYxZCIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODgzMzM5MjIsImV4cCI6MTgxOTg2OTkyMn0.PepI5MZswuQhZVRpB2kr98S0VwIeAorfBVQeBpqqZtVdaLiFTTAush7BLimtw8qgs22exdX7wE6KCCnQ352GDA',
})
app.use(ToastService)
app.use(ConfirmationService)

/**
 * 语言变化的**副作用中心**。
 *
 * <p>这几件事都必须跟着语言走，而且都不受 vue-i18n 自动管辖 ——
 * 少接一个就会出现"页面是英文、日期还是中文"这类半翻译状态：</p>
 * <ol>
 *   <li>{@code <html lang>}：影响屏幕阅读器发音与搜索引擎的语言判定，属于可访问性 + SEO 的硬要求；</li>
 *   <li>{@code dayjs}：日期 / 时长格式化；</li>
 *   <li>{@code PrimeVue}：组件内置文案。</li>
 * </ol>
 *
 * <p>放在这个位置（而不是 locales/index.ts 里）是为了避开初始化顺序：
 * 这里 pinia 与 PrimeVue 都已 install 完毕，可以安全取值。</p>
 */
const primeVueInstance = app.config.globalProperties.$primevue

onLocaleChange((locale, meta) => {
  document.documentElement.lang = locale
  dayjs.locale(meta.dayjsLocale)
  if (primeVueInstance?.config) {
    primeVueInstance.config.locale = getPrimeVueLocale(locale)
  }
})

// 把全局的 toast / confirm 实例注册到桥接模块中
setFeedbackServices(app.config.globalProperties.$toast, app.config.globalProperties.$confirm)

const head = createHead()
const pinia = createPinia()

pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(head)
app.use(router)

/**
 * 语言初始化。
 *
 * <p><b>顺序很关键</b>：先 `use(i18n)` 装上实例，再用 store 里持久化的偏好覆盖它。
 * 反过来（老代码的写法）会有一个短暂窗口：i18n 先用默认语言渲染、随后跳到偏好语言 ——
 * 用户能看到一次闪烁。</p>
 *
 * <p>这里**不等** `initFrom` 完成再 mount：语言包是异步加载的，等它只会拉长白屏。
 * 首屏先按兜底语言渲染，语言包到位后 vue-i18n 会自动重渲染。</p>
 */
app.use(i18n)

const langStore = useLanguageStore()
void langStore.initFrom(langStore.language)

/**
 * 多标签页会话同步。
 *
 * <p>token 存在 sessionStorage（每个标签页一份），refresh token 是共享 Cookie。
 * 一个标签页登录、刷新 token 或退出后，其它标签页必须跟着更新，否则会拿着
 * 旧 token 一直 401，甚至拿已轮换的 refresh Cookie 去刷新。</p>
 *
 * <p>收到事件后的写回**不能再次广播**（`applyRemote*` 内部已处理），
 * 否则 A → B → A 会无限转发。详见 `utils/session-sync.ts`。</p>
 */
const userStore = useUserStore()

initSessionSync({
  onLogout: () => {
    userStore.applyRemoteLogout()
    getToast()?.add({
      severity: 'info',
      summary: '登录状态已更新',
      detail: '账号已在其他标签页退出登录',
      life: 3000,
    })
    const current = router.currentRoute.value
    if (current.path !== '/login') {
      void router.replace({
        path: '/login',
        query: current.fullPath !== '/' ? { redirect: current.fullPath } : {},
      })
    }
  },
  onToken: (token) => {
    userStore.applyRemoteToken(token)
  },
})

/**
 * 全局错误上报。
 *
 * <p>四个入口覆盖前端能"悄悄出错"的主要路径：</p>
 * <ol>
 *   <li>{@code window.onerror}：同步运行时错误；</li>
 *   <li>{@code window.onunhandledrejection}：没人 catch 的 Promise（接口错误最常见）；</li>
 *   <li>{@code app.config.errorHandler}：Vue 组件渲染 / 生命周期 / watcher 里的异常；</li>
 *   <li>{@code router.onError}：路由懒加载 chunk 失败、导航守卫抛错。</li>
 * </ol>
 *
 * <p>同一 message 1 分钟内只报一次、整体最多 5 条/分钟，且只报 message/stack/url，
 * 详见 `utils/report-error.ts`。这里仍保留 console 输出，方便本地开发直接看到。</p>
 */
window.onerror = (message, _source, _lineno, _colno, error) => {
  reportError(error ?? message)
}

router.onError((error, to) => {
  console.error('[router]', error)
  // 导航失败时 window.location 往往还停留在旧页面，用目标路由作为 url 更有排查价值
  reportError(error, {
    url: to?.fullPath ? `${window.location.origin}${to.fullPath}` : undefined,
  })
})

window.onunhandledrejection = (event) => {
  reportError(event.reason)
}

app.config.errorHandler = (error, _instance, info) => {
  console.error(`[vue] ${info}`, error)
  reportError(error)
}

app.mount('#app')
