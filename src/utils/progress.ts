/**
 * 轻量顶部加载进度条。
 *
 * 老项目用 `nprogress`，本项目不引入这个依赖：它只做一件事——
 * 路由切换时在页面顶部显示一条进度条。这里用原生 DOM 实现等价效果，
 * 避免为了一个装饰性效果增加包体和依赖维护成本。
 *
 * 用法：
 * ```ts
 * progress.start()
 * // ... 导航结束
 * progress.done()
 * ```
 */

const BAR_ID = 'route-progress-bar'

/** 进度条颜色，与主题色一致 */
const BAR_COLOR = 'var(--color-main)'

let bar: HTMLDivElement | null = null
let timer: ReturnType<typeof setInterval> | null = null
/** 当前进度（0~100） */
let value = 0

/** 懒创建进度条元素 */
function ensureBar(): HTMLDivElement {
  if (bar && document.body.contains(bar)) {
    return bar
  }

  const el = document.createElement('div')
  el.id = BAR_ID
  // 用内联样式：这些元素是运行时创建的，无法被 UnoCSS 静态扫描到
  Object.assign(el.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0%',
    height: '2px',
    backgroundColor: BAR_COLOR,
    zIndex: '9999',
    transition: 'width 0.2s ease, opacity 0.3s ease',
    opacity: '1',
    pointerEvents: 'none',
  })

  document.body.appendChild(el)
  bar = el
  return el
}

/** 清理定时器 */
function clearTimer(): void {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

export const progress = {
  /** 开始：进度快速推到 90% 以内，之后缓慢逼近，营造“还在加载”的感觉 */
  start(): void {
    const el = ensureBar()
    clearTimer()
    value = 0
    el.style.opacity = '1'
    el.style.width = '0%'

    // 先跳到 20%，再逐步逼近 90%
    requestAnimationFrame(() => {
      value = 20
      el.style.width = '20%'
    })

    timer = setInterval(() => {
      // 越接近 90% 增长越慢
      const step = (90 - value) / 10
      value = Math.min(90, value + Math.max(step, 0.5))
      el.style.width = `${value}%`
    }, 200)
  },

  /** 完成：推到 100% 后淡出并移除 */
  done(): void {
    clearTimer()
    if (!bar) return

    const el = bar
    value = 100
    el.style.width = '100%'

    setTimeout(() => {
      el.style.opacity = '0'
      setTimeout(() => {
        el.remove()
        if (bar === el) bar = null
      }, 300)
    }, 150)
  },
}
