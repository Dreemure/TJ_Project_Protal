import { test, expect } from '@playwright/test'
test.use({ headless: true })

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
    if (path === '/aigc/chat') {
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
    const data =
      path === '/aigc/capabilities'
        ? { chatEnabled: true, audioEnabled: false }
        : path === '/aigc/session/history'
          ? []
          : path === '/aigc/session'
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
  await page.getByRole('textbox', { name: '你的问题' }).fill('推荐 Java 入门课程')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByText('建议先学习 Java 基础。', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Java 入门 · ¥99.00' })).toBeVisible()
  await page.getByRole('button', { name: '查看课程并确认订单' }).click()
  await expect(page).toHaveURL(/courseIds=1900000000000000001/)
})

test('未启用时保留会话记录并禁用发送', async ({ page }) => {
  await page.route('**/aigc/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const data =
      path === '/aigc/capabilities'
        ? { chatEnabled: false, audioEnabled: false }
        : path === '/aigc/session/history'
          ? []
          : { id: '12345678-1234-1234-1234-123456789012' }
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
  await expect(page.getByRole('status')).toHaveText('学习助手暂未启用，会话记录仍可查看。')
  await page.getByRole('textbox', { name: '你的问题' }).fill('你好')
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeDisabled()
})
