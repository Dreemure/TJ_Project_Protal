import { test, expect } from '@playwright/test'
test.use({ headless: true })

test.beforeEach(async ({ page }) => {
  await page.route(
    /\/(user\/v2\/users\/me|auth\/v2\/sign-keys|learning\/v2\/lessons\/now)$/,
    async (route) => {
      const request = route.request()
      await route.fulfill({
        status: request.method() === 'OPTIONS' ? 204 : 200,
        headers: {
          'access-control-allow-origin': request.headers().origin ?? new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers':
            request.headers()['access-control-request-headers'] ?? 'content-type,authorization',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
        },
        json:
          request.method() === 'OPTIONS' ? undefined : { code: 200, data: { name: '测试学员' } },
      })
    },
  )
})

test('学习助手显示回复、课程和订单确认入口', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('token', 'test-token'))
  await page.route('**/aigc/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const headers = {
      'access-control-allow-origin': route.request().headers().origin ?? 'http://localhost:5173',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers':
        route.request().headers()['access-control-request-headers'] ?? 'content-type,authorization',
      'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (path.endsWith('/aigc/chat')) {
      const events = [
        {
          eventType: 'param',
          eventData: {
            name: 'searchCourses',
            data: [{ id: '1900000000000000001', name: 'Java 入门', price: 9900 }],
          },
        },
        {
          eventType: 'param',
          eventData: { name: 'prePlaceOrder', data: { courses: [{ id: '1900000000000000001' }] } },
        },
        { eventType: 'data', eventData: '建议先学习 Java 基础。' },
        { eventType: 'stop', eventData: '' },
      ]
      await route.fulfill({
        headers,
        contentType: 'text/event-stream',
        body: events.map((event) => 'data: ' + JSON.stringify(event) + '\n\n').join(''),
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
      headers,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    })
  })
  await page.goto('/assistant')
  await expect(page.getByRole('heading', { name: '天机学习助手' })).toBeVisible()
  await page.getByRole('button', { name: /制定学习计划/ }).click()
  await expect(page.getByRole('textbox', { name: '你的问题' })).toHaveValue(/学习 Java/)
  await page.getByRole('textbox', { name: '你的问题' }).fill('推荐 Java 入门课程')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByText('建议先学习 Java 基础。', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /Java 入门.*¥99.00/ })).toBeVisible()
  await page.getByRole('link', { name: '查看课程并确认订单' }).click()
  await expect(page).toHaveURL(/courseIds=1900000000000000001/)
})

test('未启用时保留会话记录并禁用发送', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('token', 'test-token'))
  await page.route('**/aigc/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const data = path.endsWith('/aigc/capabilities')
      ? { chatEnabled: false, audioEnabled: false }
      : path.endsWith('/aigc/session/history')
        ? [{ id: '12345678-1234-1234-1234-123456789012', title: '学习记录' }]
        : [{ role: 'assistant', content: '上次聊到了 Java 集合。' }]
    await route.fulfill({
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': route.request().headers().origin ?? 'http://localhost:5173',
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers':
          route.request().headers()['access-control-request-headers'] ?? 'content-type',
      },
      body: JSON.stringify({ code: 200, data }),
    })
  })
  await page.goto('/assistant')
  await expect(page.getByText('学习助手暂未启用，会话记录仍可查看。')).toBeVisible()
  await expect(page.getByRole('status').getByRole('link', { name: '浏览课程' })).toBeVisible()
  await expect(page.getByText('上次聊到了 Java 集合。')).toBeVisible()
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeDisabled()
})

test('访客在手机上可浏览学习助手界面，并在登录后返回', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const assistantRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/aigc/')) {
      assistantRequests.push(request.url())
    }
  })
  await page.goto('/assistant')
  const assistant = page.locator('.study')
  await expect(assistant.getByRole('heading', { name: '今天想学点什么？' })).toBeVisible()
  await expect(assistant.getByRole('textbox', { name: '你的问题' })).toBeInViewport()
  const toggle = assistant.getByRole('button', { name: '对话历史' })
  await toggle.click()
  await expect(assistant.getByRole('heading', { name: '最近对话' })).toBeVisible()
  await toggle.click()
  await assistant.getByRole('button', { name: /制定学习计划/ }).click()
  await expect
    .poll(() => new URL(page.url()).searchParams.get('redirect'))
    .toBe('/assistant?prompt=0')
  expect(assistantRequests).toEqual([])
})
