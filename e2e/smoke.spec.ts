/**
 * 公开前的冒烟用例（PR 必跑，不依赖真实后端 / 真实支付）。
 *
 * 覆盖：登录、搜索、课程详情、加购物车 / 下单一入口、AI 助手入口、多标签页会话同步。
 * 所有接口都在浏览器侧用 page.route 拦截并返回固定数据；只有页面与静态资源走本地 Vite。
 */
import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

/** 本地页面源：这些请求继续走 Vite（dev 5173 / preview 4173） */
const PAGE_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
])

/** 网关路由前缀；命中这些路径才当作接口，避免误伤页面 / 静态资源 */
const API_PREFIXES = [
  '/auth/',
  '/user/',
  '/course/',
  '/search/',
  '/learning/',
  '/trade/',
  '/remark/',
  '/media/',
  '/promotion/',
  '/exam/',
  '/aigc/',
]

const COURSE_ID = '123'
const COURSE_NAME = 'Java 零基础入门'

const COURSE = {
  id: COURSE_ID,
  name: COURSE_NAME,
  coverUrl: '',
  price: 9900,
  nowPrice: 9900,
  cataTotalNum: 12,
  validDuration: 12,
  score: 98,
  cateNames: '后端开发/Java',
  introduce: '从零开始学 Java，覆盖语法、集合、并发与项目实战。',
  isShow: true,
}

const SEARCH_COURSE = {
  id: '1900000000000000001',
  name: 'Java 入门',
  coverUrl: '',
  price: 9900,
  nowPrice: 9900,
  cateNames: '后端开发/Java',
}

/** 统一 CORS 头：接口在 localhost:10010（跨源），缺了浏览器会直接拦掉响应 */
function corsHeaders(route: Route): Record<string, string> {
  const headers = route.request().headers()
  return {
    'access-control-allow-origin': headers.origin ?? 'http://localhost:5173',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers':
      headers['access-control-request-headers'] ?? 'content-type,authorization',
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
  }
}

/** 按路径返回固定业务数据（顺序敏感：更具体的放前面） */
function resolveApi(path: string, method: string): unknown {
  if (path === '/auth/v2/client-errors') return null
  if (path.endsWith('/auth/v2/accounts/login') && method === 'POST') return 'smoke-token'
  if (path.endsWith('/user/v2/users/me')) {
    return { id: '1', name: '测试学员', avatar: '', phone: '13500010003' }
  }
  if (path.endsWith('/auth/v2/sign-keys')) return { keys: [] }
  if (path.endsWith('/course/v2/categorys/all')) return []
  if (path.endsWith('/learning/v2/lessons/now')) return []
  if (path.endsWith('/search/v2/search/trending')) return []
  if (path.includes('/search/v2/recommend/')) return []
  if (path.endsWith('/search/v2/courses/portal')) {
    return { list: [SEARCH_COURSE], total: 1, pages: 1 }
  }
  if (path.includes('/course/v2/courses/baseInfo/')) return COURSE
  if (path.includes('/course/v2/courses/teachers/')) return []
  if (path.includes('/course/v2/courses/catas/')) return []
  if (path.includes('/learning/v2/lessons/')) return null
  if (path.endsWith('/remark/v2/collects/list')) return []
  if (path.endsWith('/trade/v2/carts')) return method === 'GET' ? [] : null
  if (path.includes('/trade/v2/orders/prePlaceOrder')) {
    return { orderId: 'order-1', totalAmount: 9900, discounts: [], courses: [COURSE] }
  }
  if (path.endsWith('/trade/v2/orders/placeOrder')) return { orderId: 'order-1', payAmount: 9900 }
  // 其余接口一律返回空数据：冒烟只关心关键路径，不关心首页每个推荐位
  return null
}

/** 给页面装上网关 mock；页面 / 静态资源继续走本地服务 */
async function mockApi(page: Page): Promise<void> {
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api(?=\/)/, '')

    const isPageOrigin = PAGE_ORIGINS.has(url.origin)
    const looksLikeApi = API_PREFIXES.some((prefix) => path.startsWith(prefix))

    // 页面、HMR、静态资源：放行（API 同源部署时靠 /api 前缀识别）
    if (!looksLikeApi && (request.resourceType() === 'document' || isPageOrigin)) {
      await route.continue()
      return
    }

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders(route) })
      return
    }

    if (path === '/auth/v2/client-errors') {
      await route.fulfill({ status: 204, headers: corsHeaders(route) })
      return
    }

    await route.fulfill({
      status: 200,
      headers: { ...corsHeaders(route), 'content-type': 'application/json' },
      body: JSON.stringify({
        code: 200,
        data: resolveApi(path, request.method()),
      }),
    })
  })
}

/** 预置登录态（sessionStorage 是每标签页独立的，必须逐页注入） */
async function seedToken(page: Page, token = 'smoke-token'): Promise<void> {
  await page.addInitScript((value) => sessionStorage.setItem('token', value), token)
}

test('登录：账号密码登录后进入首页并写入 token', async ({ page }) => {
  await mockApi(page)
  await page.goto('/login')

  await page.getByPlaceholder('请输入用户名或手机号').fill('13500010003')
  await page.getByPlaceholder('请输入密码').fill('123456')
  // 登录页背景是自动播放的 video，会盖住按钮；直接派发 click 给按钮，绕过命中测试
  await page.locator('div.bt', { hasText: '登 录' }).dispatchEvent('click')

  await expect(page).toHaveURL(/\/main/)
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('token'))).toBe('smoke-token')
  // 头部入口在登录后可见，顺带验证布局没有崩
  await expect(page.getByRole('link', { name: '学习助手' })).toBeVisible()
})

test('搜索：首页输入关键词回车，进入搜索结果并看到课程', async ({ page }) => {
  await seedToken(page)
  await mockApi(page)
  await page.goto('/main')

  const search = page.getByPlaceholder('搜索课程').first()
  await search.fill('Java')
  await search.press('Enter')

  await expect(page).toHaveURL(/\/classSearch\?key=Java/)
  await expect(page.getByText(SEARCH_COURSE.name, { exact: true }).first()).toBeVisible()
})

test('课程详情：加入购物车 + 立即购买入口（不进入真实支付）', async ({ page }) => {
  await seedToken(page)
  await mockApi(page)
  await page.goto(`/classDetails?id=${COURSE_ID}`)

  await expect(page.getByRole('heading', { name: COURSE_NAME })).toBeVisible()
  await page.getByRole('button', { name: '加入购物车' }).click()
  await expect(page.getByText('已加入购物车', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '立即购买' }).click()
  await expect(page).toHaveURL(new RegExp(`/pay/settlement\\?courseIds=${COURSE_ID}`))
})

test('AI 助手：从头部入口进入，发送问题后看到流式回复', async ({ page }) => {
  await seedToken(page)
  await mockApi(page)
  await page.route('**/aigc/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders(route) })
      return
    }
    const path = new URL(request.url()).pathname.replace(/^\/api(?=\/)/, '')
    if (path.endsWith('/aigc/chat')) {
      const events = [
        { eventType: 'data', eventData: '建议先学习 Java 基础。' },
        { eventType: 'stop', eventData: '' },
      ]
      await route.fulfill({
        headers: { ...corsHeaders(route), 'content-type': 'text/event-stream' },
        body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''),
      })
      return
    }
    const data = path.endsWith('/aigc/capabilities')
      ? { chatEnabled: true, audioEnabled: false }
      : path.endsWith('/aigc/session/history')
        ? []
        : path.endsWith('/aigc/session')
          ? { id: '12345678-1234-1234-1234-123456789012', title: '新会话' }
          : null
    await route.fulfill({
      headers: { ...corsHeaders(route), 'content-type': 'application/json' },
      body: JSON.stringify({ code: 200, data }),
    })
  })

  await page.goto('/main')
  await page.getByRole('link', { name: '学习助手' }).click()
  await expect(page.getByRole('heading', { name: '天机学习助手' })).toBeVisible()

  await page.getByRole('textbox', { name: '你的问题' }).fill('推荐 Java 入门课程')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByText('建议先学习 Java 基础。', { exact: true })).toBeVisible()
})

test('多标签页：token 广播同步、登出广播清理其它标签页', async ({ context }) => {
  const pageA = await context.newPage()
  const pageB = await context.newPage()
  await seedToken(pageA)
  await seedToken(pageB)
  await mockApi(pageA)
  await mockApi(pageB)

  await pageA.goto('/main')
  await pageB.goto('/main')
  await expect(pageA.getByRole('link', { name: '学习助手' })).toBeVisible()
  await expect(pageB.getByRole('link', { name: '学习助手' })).toBeVisible()

  // 模拟标签页 A 刷新 token：B 应静默写入新 token，而不是继续拿旧 token 请求
  await pageA.evaluate(() => {
    const channel = new BroadcastChannel('tj-portal-session')
    channel.postMessage({ type: 'token', token: 'rotated-token', version: 1 })
    setTimeout(() => channel.close(), 100)
  })
  await expect
    .poll(() => pageB.evaluate(() => sessionStorage.getItem('token')))
    .toBe('rotated-token')

  // 模拟标签页 A 退出：B 必须清会话并回到登录页
  await pageA.evaluate(() => {
    const channel = new BroadcastChannel('tj-portal-session')
    channel.postMessage({ type: 'logout', version: 1 })
    setTimeout(() => channel.close(), 100)
  })
  await expect(pageB).toHaveURL(/\/login/)
  await expect.poll(() => pageB.evaluate(() => sessionStorage.getItem('token'))).toBeNull()
})
