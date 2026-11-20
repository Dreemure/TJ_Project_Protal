/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

/**
 * 用户端改造的视觉与行为验证（GSAP / 无限加载 / 差分图轮播 / 骨架屏）。
 *
 * <p><b>为什么要把接口拦截掉</b>：e2e 跑在本地与 CI 上都没有后端（`api.tianji.com` 不可达），
 * 真实请求会全部失败，页面上只会是空状态 —— 那既验证不了"无限加载"，也截不出有内容的图。
 * 这里用 Playwright 的 `route` 提供**确定性的假数据**，于是可以断言：</p>
 * <ul>
 *   <li>首屏只加载第 1 页（12 条），滚到底自动追加第 2 页（24 条）；</li>
 *   <li>39 条数据在第 4 页之前结束，底部出现"没有更多了"而**不是一直转圈**；</li>
 *   <li>切换分类会清空已加载数据（不会新旧混杂），并把分类名写进 URL；</li>
 *   <li>失败（第 2 页 / 第 1 页）都给出重试入口，且不与"没有更多"混淆；</li>
 *   <li>`prefers-reduced-motion: reduce` 下内容依然可见（动效不能吃掉内容）；</li>
 *   <li>移动端（375px）不出现横向滚动条、横幅按移动端高度渲染、能触摸滑动切图；</li>
 *   <li>路由切走后 GSAP 的 tween / ScrollTrigger 全部被清理（不泄漏）。</li>
 * </ul>
 *
 * <p>所有断言都只依赖我们自己造的数据，不依赖后端。</p>
 *
 * <p>文件顶部的 `reference lib="dom"`：`e2e/tsconfig.json` 继承 `@tsconfig/node24`（不含 DOM 库），
 * 而 `page.evaluate()` 的回调是**在浏览器里执行**的，需要 `window` / `document` 的类型。
 * 不加这行，`vp check` 的类型检查会报 TS2304 / TS2584。</p>
 */

/** 造一批课程数据，条数固定，便于断言分页 */
const TOTAL_COURSES = 39
const PAGE_SIZE = 12

const makeCourse = (index: number, categoryName = 'Java'): Record<string, unknown> => ({
  id: `course-${categoryName}-${index}`,
  name: `${categoryName} 实战课程 ${index + 1}`,
  coverUrl: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="%23dfe6f2"/><text x="160" y="96" font-size="20" fill="%232080f7" text-anchor="middle">cover ${index + 1}</text></svg>`,
  )}`,
  teacher: `讲师${(index % 6) + 1}`,
  sections: 20 + (index % 10),
  sold: 100 + index * 7,
  price: index % 3 === 0 ? 0 : 9900 + index * 100,
})

const CATEGORIES = [
  { id: 1, name: 'Java', level: 1, children: [{ id: 11, name: 'Java基础' }] },
  { id: 2, name: '前端', level: 1, children: [{ id: 21, name: 'Vue' }] },
  { id: 3, name: 'Python', level: 1, children: [{ id: 31, name: '爬虫' }] },
]

/** 统一响应体：`{ code, msg, data }` */
const ok = (data: unknown): { status: number; body: string } => ({
  status: 200,
  body: JSON.stringify({ code: 200, msg: 'ok', data }),
})

/**
 * 把后端接口全部替换成假数据。
 *
 * 注册顺序有讲究：Playwright 的 `page.route` 是**后注册先匹配**，
 * 所以精确路径写在前面、"其它全部放行"的兜底写在最后。
 */
const mockApi = async (page: Page, options: { delayMs?: number } = {}): Promise<void> => {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    /**
     * 剥掉 host 上可能带的 `/api` 前缀后再匹配。
     *
     * ⚠️ 这一步不能省。各环境的网关地址在 `src/config/proxy.ts` 里是：
     *   development → `http://api.tianji.com`            （**无**路径前缀）
     *   production  → `https://tjxt-user-t.itheima.net/api`（**带** `/api`）
     * 所以同一条业务接口在两种模式下 pathname 分别是
     *   `/search/v2/courses/portal` 与 `/api/search/v2/courses/portal`。
     *
     * 不归一化的话，`pnpm dev`（baseURL 5173）下全部命中、而 `CI=true`
     * （preview 4173，走 production 配置）下**全部落空** ——
     * 于是兜底分支 `route.continue()` 把请求真的发到那个不可达的远程域名，
     * 页面显示 "Network Error"，用例全红。
     * 这个失败模式很有迷惑性：dev 下怎么跑都是绿的。
     */
    const path = url.pathname.replace(/^\/api(?=\/)/, '')
    if (!path.startsWith('/search/') && !path.startsWith('/course/')) {
      await route.continue()
      return
    }
    if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs))

    if (path === '/course/v2/categorys/all') {
      await route.fulfill(ok(CATEGORIES))
      return
    }
    if (path.startsWith('/search/v2/recommend/')) {
      await route.fulfill(ok(Array.from({ length: 4 }, (_, i) => makeCourse(i))))
      return
    }
    if (path === '/search/v2/courses/portal') {
      const pageNo = Number(url.searchParams.get('pageNo') ?? '1')
      const pageSize = Number(url.searchParams.get('pageSize') ?? String(PAGE_SIZE))
      const categoryId = url.searchParams.get('categoryIdLv1')
      // 换了分类就换一批 id：这样可以断言"切换后旧数据没有残留"
      const categoryName = CATEGORIES.find((item) => String(item.id) === categoryId)?.name ?? '全部'
      const total = categoryId ? 5 : TOTAL_COURSES
      const start = (pageNo - 1) * pageSize
      const list = Array.from({ length: Math.max(0, Math.min(pageSize, total - start)) }, (_, i) =>
        makeCourse(start + i, categoryName),
      )
      await route.fulfill(
        ok({ total, pages: Math.max(1, Math.ceil(total / pageSize)), list, pageNo, pageSize }),
      )
      return
    }
    // 其余接口（兴趣 / 讲师 / 详情…）返回空，页面应各自落到空状态而不是崩掉
    await route.fulfill(ok(null))
  })
}

/**
 * 无限加载区域的课程卡片。
 *
 * ⚠️ 必须限定在 `[data-course-grid]` 里：推荐位（直播公开课 / 新课推荐 / 精品好课）
 * 的卡片也带 `data-reveal-card`，不限定的话条数断言会把它们一起数进来。
 */
const courseGrid = (page: Page) => page.locator('[data-course-grid] [data-reveal-card]')

/**
 * 逐步滚到页面底部（模拟滚轮/触控板，而不是"一把跳到底"）。
 *
 * ⚠️ 两个坑：
 *   1. 不能一句 `window.scrollTo(0, scrollHeight)`：`IntersectionObserver` 只在
 *      **相交状态发生变化**时回调，一把跳到底会让哨兵从"视口下方"直接变成"视口上方"，
 *      前后都不相交 → 没有回调 → 这一跳不触发加载；
 *   2. 目标高度要在**进入循环前**取一次：循环里边滚边读 `scrollHeight` 会一路追着
 *      新追加的内容滚下去，把"翻一页"变成"一次翻到底"。
 */
const scrollToBottom = async (page: Page): Promise<void> => {
  // 并行跑整套用例时，页面可能不是"当前活动标签页"：Chromium 对不可见页面会暂停
  // requestAnimationFrame、降低渲染节奏，无限加载的触发会因此变慢。
  // 这里先把它激活，让滚动与观察者回调都按正常节奏走（实现里另有定时器兜底）。
  await page.bringToFront()
  await page.evaluate(async () => {
    const target = document.body.scrollHeight
    const step = Math.round(window.innerHeight * 0.8)
    for (let y = window.scrollY; y < target; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, target)
  })
}

test.describe('课程列表页：无限加载', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page)
  })

  test('首屏只加载第 1 页，滚到底自动追加，最后给出"没有更多了"', async ({ page }) => {
    await page.goto('/classList')

    // 首屏：只有 1 页（12 条）。接口返回很快，如果实现里有"连锁加载"的 bug，这里会是 39 条
    await expect(courseGrid(page)).toHaveCount(PAGE_SIZE)
    // 还没到底，不该出现"没有更多了"
    await expect(page.getByText('没有更多了')).toHaveCount(0)

    // 滚到底 → 追加下一批。
    // 这里断言"变多了"而不是精确的 24：哨兵在补完一批后仍然可见时会继续补下一批
    // （列表没铺满一屏就该继续取，这是刻意的行为），精确条数会随滚动速度变化。
    await scrollToBottom(page)
    await expect.poll(() => courseGrid(page).count()).toBeGreaterThan(PAGE_SIZE)

    // 反复滚到底，直到 39 条取完
    for (let i = 0; i < 6; i += 1) {
      if ((await page.getByText('没有更多了').count()) > 0) break
      await scrollToBottom(page)
      await page.waitForTimeout(300)
    }

    await expect(courseGrid(page)).toHaveCount(TOTAL_COURSES)
    // 到底之后必须有明确提示（而不是永远转圈）
    await expect(page.getByText('没有更多了')).toBeVisible()
    await expect(page.getByText('正在加载更多…')).toHaveCount(0)
  })

  test('切换排序会清空已加载数据，从第 1 页重来', async ({ page }) => {
    await page.goto('/classList')
    await expect(courseGrid(page)).toHaveCount(PAGE_SIZE)
    await scrollToBottom(page)
    await expect.poll(() => courseGrid(page).count()).toBeGreaterThan(PAGE_SIZE)

    // 先回到顶部再切排序：留在底部的话，"到底自动补齐"会紧接着发生，
    // 那样就观察不出"已加载数据被清空"这件事了
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(200)
    await page.getByRole('button', { name: '最新' }).click()

    // 排序切换只换 sortBy，数据仍是 39 条 —— 但必须回到"只有第 1 页"（不残留上一批）
    await expect(courseGrid(page)).toHaveCount(PAGE_SIZE)
  })

  test('切换分类会清空已加载数据（不会新旧混杂）', async ({ page }) => {
    await page.goto('/classList')
    await expect(courseGrid(page)).toHaveCount(PAGE_SIZE)
    await scrollToBottom(page)
    await expect.poll(() => courseGrid(page).count()).toBeGreaterThan(PAGE_SIZE)

    // 切到「Java」分类：假数据里该分类只有 5 条
    await page.getByRole('button', { name: 'Java', exact: true }).click()

    await expect(courseGrid(page)).toHaveCount(5)
    // 旧数据（"全部"分类的课程名）必须消失。
    // ⚠️ 断言都限定在无限加载的栅格里：推荐位区块用的是同一批假数据，
    // 不限定的话 `getByText` 会命中 3 个元素（strict mode 直接报错）。
    await expect(page.getByText('全部 实战课程 1', { exact: true })).toHaveCount(0)
    await expect(
      courseGrid(page).getByText('Java 实战课程 1', { exact: true }).first(),
    ).toBeVisible()
    // 分类要写进 URL（详情页面包屑"点分类跳回来"的契约），且写的是**分类名**不是 id
    await expect(page).toHaveURL(/category=Java/)
  })

  test('第 2 页失败：给出重试入口，且不与"没有更多"混淆', async ({ page }) => {
    /** 记录每次请求的页码：断言"重试还是第 2 页"比数卡片更准（也更能说明没重发第 1 页） */
    const requestedPages: number[] = []
    await page.route('**/search/v2/courses/portal*', async (route) => {
      const pageNo = Number(new URL(route.request().url()).searchParams.get('pageNo') ?? '1')
      requestedPages.push(pageNo)
      if (requestedPages.length === 1) {
        // 第 1 页成功（1 条），但 total/pages 说明后面还有 3 页
        await route.fulfill(ok({ total: TOTAL_COURSES, pages: 4, list: [makeCourse(0)] }))
        return
      }
      if (requestedPages.length === 2) {
        // 第 2 页失败
        await route.abort('failed')
        return
      }
      // 重试成功后补上第 2 页（后面若继续加载第 3 页，也只是"到底部继续补"，不影响本用例的断言）
      await route.fulfill(ok({ total: TOTAL_COURSES, pages: 4, list: [makeCourse(12)] }))
    })

    await page.goto('/classList')
    await expect(courseGrid(page)).toHaveCount(1)

    await scrollToBottom(page)
    await expect(page.getByRole('button', { name: '重新加载' })).toBeVisible()
    await expect(page.getByText('没有更多了')).toHaveCount(0)

    // 点重试
    await page.getByRole('button', { name: '重新加载' }).click()
    await expect.poll(() => requestedPages.length).toBeGreaterThan(2)

    // 关键断言：重试发的仍然是**第 2 页**（失败不改 pageNo，既不漏页也不重发第 1 页），
    // 而且第 1 页从头到尾只请求过一次（列表里不会出现重复卡片）
    expect(requestedPages[2]).toBe(2)
    expect(requestedPages.filter((item) => item === 1)).toHaveLength(1)

    // 页面上：数据追加进来了、失败提示消失、第 2 页的内容出现
    await expect.poll(() => courseGrid(page).count()).toBeGreaterThan(1)
    await expect(page.getByRole('button', { name: '重新加载' })).toHaveCount(0)
    await expect(
      courseGrid(page).getByText('Java 实战课程 13', { exact: true }).first(),
    ).toBeVisible()
  })

  test('第一页就失败：也给重试入口（不是一片空白）', async ({ page }) => {
    let calls = 0
    await page.route('**/search/v2/courses/portal*', (route) => {
      calls += 1
      return route.abort('failed')
    })

    await page.goto('/classList')

    // 首屏失败：必须有重试入口，且不能显示"没有更多了"，也不能有卡片
    await expect(page.getByRole('button', { name: '重新加载' })).toBeVisible()
    await expect(page.getByText('没有更多了')).toHaveCount(0)
    await expect(courseGrid(page)).toHaveCount(0)

    // 点重试 → 真的会重新发请求（而不是按钮没接上）
    await page.getByRole('button', { name: '重新加载' }).click()
    await expect.poll(() => calls).toBeGreaterThan(1)
  })
})

test.describe('差分图轮播', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page)
  })

  test('自动播放会换图，序号跟着更新', async ({ page }) => {
    await page.goto('/classList')
    const banner = page.locator('.banner')
    await expect(banner).toBeVisible()

    await expect(banner.getByText('1 / 3')).toBeVisible()
    // 间隔 3s（课程列表页的配置），等它自己切一次
    await expect(banner.getByText('2 / 3')).toBeVisible({ timeout: 15_000 })
  })

  test('触摸滑动可以切图（移动端必须能划）', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 })
    await page.goto('/classList')
    const banner = page.locator('.banner')
    await banner.scrollIntoViewIfNeeded()
    await expect(banner.getByText('1 / 3')).toBeVisible()

    // 手动派发 pointer 事件序列：组件监听的就是 Pointer Events
    // （见 DiffSwiper 的 onPointerDown / onPointerMove / onPointerUp）
    await banner.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      const y = rect.top + rect.height / 2
      const startX = rect.left + rect.width * 0.8
      const fire = (type: string, x: number): void => {
        el.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        )
      }
      fire('pointerdown', startX)
      fire('pointermove', startX - 30)
      fire('pointermove', startX - 120)
      fire('pointerup', startX - 120)
    })

    await expect(banner.getByText('2 / 3')).toBeVisible()
  })
})

test.describe('首页 / 课程列表：骨架屏与响应式', () => {
  test('首页轮播按原图比例缩放，桌面分类详情可从侧栏展开', async ({ page }) => {
    await mockApi(page)
    await page.goto('/main')
    const banner = page.locator('.home-hero__banner')
    const category = page.locator('.home-hero__sidebar')

    for (const [width, offset, size] of [
      [1366, 'x', 'width'],
      [960, 'x', 'width'],
      [390, 'y', 'height'],
    ] as const) {
      await page.setViewportSize({ width, height: 800 })
      await expect(banner).toBeVisible()
      await expect(banner.locator('img').first()).toHaveCSS('object-fit', 'contain')
      const frame = (await banner.boundingBox())!
      const sidebar = (await category.boundingBox())!
      expect(frame.width / frame.height).toBeCloseTo(1792 / 764, 2)
      expect(sidebar[offset] + sidebar[size]).toBeLessThan(frame[offset])
    }

    await page.setViewportSize({ width: 820, height: 800 })
    await category.getByText('Java', { exact: true }).hover()
    const details = category.locator('.category-details')
    await expect(details.getByText('Java基础 :', { exact: true })).toBeVisible()
    await expect(details).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    const panel = (await details.boundingBox())!
    const sidebar = (await category.boundingBox())!
    const frame = (await banner.boundingBox())!
    expect(panel.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width - 1)
    expect(panel.x + panel.width).toBeLessThanOrEqual(frame.x + frame.width + 1)
    await details.getByText('Java基础 :', { exact: true }).click()
    await expect(page).toHaveURL(/\/classSearch\?type=categoryIdLv2&id=11/)
  })

  test('数据到达前显示骨架屏（形状与真实卡片对齐）', async ({ page }) => {
    await mockApi(page, { delayMs: 1500 })
    await page.goto('/classList')

    // PrimeVue Skeleton 渲染的是 `.p-skeleton`
    await expect(page.locator('.p-skeleton').first()).toBeVisible()
    // 骨架期间不应出现"空状态"或"0 门课程"这类会造成误解的文案
    await expect(page.getByText('该分类下暂无课程，换个分类看看')).toHaveCount(0)

    // 数据到达后骨架消失、卡片出现
    await expect(courseGrid(page).first()).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('.p-skeleton')).toHaveCount(0)
  })

  test('首页在减弱动效模式下内容依然完整可见', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await mockApi(page)
    await page.goto('/main')

    // 推荐位卡片（GSAP 的 stagger 入场在 reduce 模式下必须"直接可见"）
    await expect(page.locator('[data-reveal-card]').first()).toBeVisible()
    // 横幅（差分图轮播）也要正常渲染
    await expect(page.locator('.banner')).toBeVisible()
    await context.close()
  })

  test('移动端 375px：没有横向滚动条，横幅按移动端高度渲染', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 })
    await mockApi(page)
    await page.goto('/classList')

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(1)

    // 横幅在移动端是 180px（桌面 388px）—— 守住"断点没有退化成桌面高度"
    const height = await page.locator('.banner').evaluate((el) => el.getBoundingClientRect().height)
    expect(Math.round(height)).toBe(180)
  })
})

/**
 * 带重试的导航。
 *
 * <p>本套 e2e 跑在 **Vite dev server** 上（按需编译），整套用例并行时会有十几个页面
 * 同时来拉模块，偶发 `net::ERR_ABORTED`。这是开发服务器的吞吐问题，不是被测行为，
 * 所以这里对"打开页面"这一步做一次重试，避免把环境抖动记成功能失败。</p>
 */
const gotoWithRetry = async (page: Page, url: string): Promise<void> => {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      return
    } catch (error) {
      if (attempt === 3) throw error
      await page.waitForTimeout(500)
    }
  }
}

test.describe('GSAP 资源清理', () => {
  /**
   * 这条断言依赖 dev-only 的读数钩子（`window.__tjxtAnimationStats`，见
   * `src/utils/animation.ts` 末尾）：它在 `import.meta.env.DEV` 为真时才挂上，
   * 生产构建里会被摇掉 —— 而 CI 跑的是 `vp preview`（构建产物），所以跳过。
   */
  test.skip(!!process.env.CI, '读数钩子只在 dev 构建里存在，CI 用的是构建产物')

  test('路由切走后没有残留的 tween / ScrollTrigger', async ({ page }) => {
    // dev server 按需编译，这条用例要开两个页面，给足时间（默认 30s 在并行时会不够）
    test.slow()

    await mockApi(page)

    /** 读取页面内动画资源读数（用字符串形式，避免 TS 去解析这个全局属性） */
    const readStats = `window.__tjxtAnimationStats ? window.__tjxtAnimationStats() : null`

    // 首页：区块入场 + 卡片错峰，会创建一批 ScrollTrigger。
    // 用轮询等它建起来：卡片"可见"只说明 CSS 终态没问题（动效没注册时本来就是可见的），
    // 不代表动效已经注册过 —— 直接断言容易假红也容易假绿。
    await gotoWithRetry(page, '/main')
    await expect(page.locator('[data-reveal-card]').first()).toBeVisible()
    await expect
      .poll(
        async () =>
          ((await page.evaluate(readStats)) as { scrollTriggers: number } | null)?.scrollTriggers ??
          0,
      )
      .toBeGreaterThan(0)

    const onHome = (await page.evaluate(readStats)) as {
      scrollTriggers: number
      pendingCleanups: number
    } | null
    expect(onHome).not.toBeNull()
    expect(onHome?.pendingCleanups).toBeGreaterThan(0)

    // 站内跳到一个不做动效的页面：上一页的资源必须已经清干净。
    // ⚠️ 必须用**站内跳转**（点链接）而不是 `page.goto()`：后者是整页刷新，
    // 模块状态本来就会被重置，断言"清理过了"毫无意义。
    // 首页侧栏的分类名点一下就是一次 router.push（前往 /classSearch）。
    await page.locator('.font-bt2', { hasText: 'Java' }).first().click()
    await expect(page).toHaveURL(/classSearch/)
    await page.waitForTimeout(600)

    const afterLeave = (await page.evaluate(readStats)) as {
      scrollTriggers: number
      activeTweens: number
      pendingCleanups: number
    } | null
    expect(afterLeave?.scrollTriggers).toBe(0)
    expect(afterLeave?.activeTweens).toBe(0)
    expect(afterLeave?.pendingCleanups).toBe(0)
  })
})
