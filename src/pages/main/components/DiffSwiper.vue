<script setup lang="ts">
/**
 * 差分图轮播（B 站首页那种"切图时前后两张一同位移、但错开一截"的横幅）。
 *
 * <h3>什么叫差分图效果</h3>
 * <p>关键在**两张图同向移动、但位移量不同**，于是在过渡的中间帧里，
 * 旧图与新图**同时可见且明显错位** —— 你能一眼看出"是两个图层"，而不是"一张换成另一张"。
 * 这跟常见的两种做法都不同：</p>
 * <ul>
 *   <li><b>淡入淡出</b>：两张图都不动，靠 opacity 交替。没有位移，层次感为零。</li>
 *   <li><b>反向对滑</b>：新图从右进、旧图从左出（方向相反）。这是"传送带"，
 *       中间帧两张图各占一半、拼成一条连续的横条 —— 看起来是**一个整体在滚**，
 *       而不是两个图层在错位。</li>
 * </ul>
 * <p>本组件做的是第三种：<b>两张图朝同一侧走，但旧图只走一小段并缩小、后段才淡出</b>。
 * 中间帧里旧图留在原位附近、新图从一侧压过来盖住它 —— 错位与遮挡同时发生，
 * 这就是"差分"的观感来源。</p>
 *
 * <h3>具体的时间轴（以「下一张」为例，即新图从右侧进入）</h3>
 * <pre>
 *           t=0            t≈0.45D          t=D
 *   新图    x=+100%   →    x≈+22%      →    x=0            （全宽推进，带轻微过冲）
 *   旧图    x=0       →    x≈-13%      →    x=-30%         （只走一小段）
 *   scale   1         →    0.96        →    0.92           （缩下去 = 退到后层）
 *   旧图 α  1         →    1           →    0（最后 35% 才淡）
 *   新图阴影 0        →    0.85        →    0              （前缘投影，读出"压在上面"）
 * </pre>
 * <p>三个细节决定了"像不像"：</p>
 * <ol>
 *   <li><b>旧图后段才淡出</b>。若一开始就淡，中间帧里旧图已经半透明，看起来就是交叉淡化，
 *       差分感消失。让它在前 65% 保持不透明，才是"被盖住"而不是"化掉"。</li>
 *   <li><b>新图的前缘要给一道投影</b>。没有它，两张图在中间帧的接缝只是一条硬边，
 *       会被读成"一张图被裁掉了一块"；有了投影，才读得出"新图压着旧图"。</li>
 *   <li><b>新图的缓动必须"后置"一点</b>（用 `power2.out`）。这条是**实测调出来的**：
 *       一开始用 `back.out(1.1)`（带回弹、很"弹"），结果它在前 1/4 的时间就走完大半位移 ——
 *       截图里 400ms 时新图已盖住 62%，800ms 就只剩一条缝，**双图错位的窗口一闪而过**，
 *       差分感反而没了。换成 `power2.out` 后错位窗口拉长到约一半时长，才读得出"两个图层"。
 *       ⚠️ 所以这里的缓动不是"手感偏好"，它直接决定这个效果成不成立。</li>
 * </ol>
 * <p>整套动效**只改 `transform` 与 `opacity`**（合成层属性），不碰 `left` / `margin`，
 * 所以不会逐帧触发 layout。位移用百分比而不是像素：容器宽度变化（响应式断点）时不用重算。</p>
 *
 * <h3>为什么不用 PrimeVue Carousel</h3>
 * <p>Carousel 的换图是"容器整体平移"，两张图之间没有独立的时间轴，做不出错位。
 * 这里自己实现，但保留 Carousel 具备的能力：自动播放、循环、分页点、键盘左右键，
 * 并补上移动端必须的**触摸滑动**（Pointer Events + CSS `touch-action: pan-y`，
 * 横向手势归组件、纵向滚动留给页面）。</p>
 *
 * <h3>资源清理（本组件最容易泄漏的地方）</h3>
 * <p>组件持有三类资源：GSAP 作用域、自动播放定时器、页面可见性监听。
 * 三者都在 {@link cleanup} 里释放，且 cleanup 是幂等的 —— 因为
 * `onBeforeUnmount` 与"生命周期还没建完就被卸载"两条路径都可能调到它。
 * 另外 `@/utils/animation` 里还有一层路由级兜底（见 onRouteCleanup）。</p>
 */
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComponentPublicInstance } from 'vue'

import { useI18n } from '@/locales'
import {
  createAnimationScope,
  DURATION,
  isPageVisible,
  prefersReducedMotion,
  type AnimationScope,
} from '@/utils/animation'

const props = withDefaults(
  defineProps<{
    /** 图片地址列表 */
    data?: string[]
    /** 自动切换间隔（毫秒）；首页沿用老项目的 5000，课程列表页 3000 */
    interval?: number
    /** 无障碍名称（整块横幅的说明） */
    label?: string
  }>(),
  {
    data: () => [],
    interval: 5000,
    label: '',
  },
)

const { t } = useI18n()

/** 视口元素（同时是 Pointer 事件与 GSAP 作用域的根） */
const viewport = ref<Element | null>(null)
/** 图片元素：数组 ref，索引与 `data` 一一对应 */
const slideRefs = ref<(Element | null)[]>([])
/** 每张图的前缘投影层（差分效果的"压在上面"靠它读出来） */
const edgeRefs = ref<(Element | null)[]>([])
/** 指示条内层（做进度填充） */
const barRefs = ref<(Element | null)[]>([])
/** 当前展示的下标 */
const current = ref(0)

const count = computed(() => props.data.length)
/** 不足两张就没有"轮"的意义：关掉自动播放与切换 */
const canLoop = computed(() => count.value > 1)
/** 自动播放间隔；只有一张图时为 0（等价于关闭） */
const autoplayDelay = computed(() => (canLoop.value ? props.interval : 0))
/** 横幅的无障碍名称：没传就用 i18n 的通用文案 */
const ariaLabel = computed(() => props.label || t('banner.label'))

/**
 * 视口元素 ref。
 *
 * <p>参数必须写成 Vue `VNodeRef` 的完整联合（`Element | ComponentPublicInstance | null`）：
 * 只写 `Element | null` 会因为**函数参数逆变**而报 `TS2322`
 * （元素的 ref 也可能是组件实例）。`v-for` 里那三个用 {@link bindRef} 包一层。</p>
 */
const setViewport = (el: Element | ComponentPublicInstance | null): void => {
  viewport.value = el as Element | null
}
const setSlide = (el: Element | null, index: number): void => {
  slideRefs.value[index] = el
}
const setEdge = (el: Element | null, index: number): void => {
  edgeRefs.value[index] = el
}
const setBar = (el: Element | null, index: number): void => {
  barRefs.value[index] = el
}

/**
 * `v-for` 里给元素 ref 用的包装。
 *
 * <p>⚠️ 不能直接在模板里裸写箭头函数：
 * <pre>{@code :ref="(el) => setSlide(el as Element | null, index)"}</pre>
 * Vue 的 `VNodeRef` 参数类型是 `Element | ComponentPublicInstance | null` 的三元联合，
 * 而上面这个箭头函数只声明了 `Element | null`。**函数参数是逆变的**，"收窄参数"不成立，
 * `vue-tsc` 会报 `TS2322`（本项目此前就有这个错，一直是模板里裸写导致的）。</p>
 *
 * <p>把参数放宽到完整联合、在里面再窄化，既过类型检查，也不丢掉调用点的类型约束。</p>
 */
const bindRef = (
  setter: (el: Element | null, index: number) => void,
  index: number,
): ((el: Element | ComponentPublicInstance | null) => void) => {
  return (el) => setter(el as Element | null, index)
}

// ============================================================
//  差分动效的调参（集中在这里，便于整体调手感）
// ============================================================

/** 旧图朝行进方向额外走出的距离（百分比）。越大"错位"越明显，但太大会露出背景 */
const OUTGOING_SHIFT = 30
/** 旧图缩到多小。缩小 = 视觉上退到后层，是"两层"读感的关键之一 */
const OUTGOING_SCALE = 0.92
/** 旧图保持不透明的时长占比，之后才开始淡出（早淡会变成交叉淡化，差分感消失） */
const OUTGOING_HOLD = 0.65
/** 新图前缘投影的峰值不透明度 */
const EDGE_SHADOW_PEAK = 0.85

// ============================================================
//  GSAP 作用域与换图动画
// ============================================================

let scope: AnimationScope | null = null
/** 当前换图时间线（挂在作用域里统一清理，这里保留引用是为了"打断上一次"） */
let activeTween: { kill: () => void } | null = null
/** 正在动效中：这期间忽略重复的手动切换，避免两条时间线互相打架 */
let animating = false

/** 取第 index 张的元素（可能还没挂载） */
const slideEl = (index: number): HTMLElement | null =>
  (slideRefs.value[index] as HTMLElement | null) ?? null
/** 取第 index 张的前缘投影层 */
const edgeEl = (index: number): HTMLElement | null =>
  (edgeRefs.value[index] as HTMLElement | null) ?? null

/**
 * 计算"带方向的最短步数"。
 *
 * <p>循环轮播里从第 4 张切到第 0 张，是往前走 1 步，不是往回退 3 步。
 * 用带符号的步数换算位移方向，循环切换时图片才会"从右边进来"而不是"从左边倒退"。</p>
 */
const signedStep = (from: number, to: number): number => {
  const total = count.value
  if (total <= 1) return 0
  let step = to - from
  if (step > total / 2) step -= total
  if (step < -total / 2) step += total
  return step === 0 ? 1 : step
}

/** 把某一张摆到指定状态（不播动画）—— 用于打断上一次未完成的切换 */
const place = (el: HTMLElement | null, xPercent: number, opacity: number, scale: number): void => {
  if (!el || !scope) return
  scope.gsap.killTweensOf(el)
  scope.gsap.set(el, { xPercent, opacity, scale })
}

/** 把某张图的投影层摆到指定透明度 */
/**
 * 把投影层摆到"新图的前缘"上。
 *
 * <p>前缘是哪一边取决于行进方向：正向（新图从右进）前缘是**左**边缘，
 * 反向（新图从左进）前缘是**右**边缘。投影必须落在分界线上才能把硬边接缝
 * 读成"有厚度的压盖"，落在另一侧就等于没画。</p>
 *
 * <p>用 `left/right + scaleX` 翻转，而不是按容器宽度算像素位移 ——
 * 容器宽度是流式的（响应式断点会变），算两次就会在某个断点上错位。</p>
 */
const placeEdge = (el: HTMLElement | null, opacity: number, dirSign = 1): void => {
  if (!el || !scope) return
  scope.gsap.killTweensOf(el)
  const forward = dirSign >= 0
  scope.gsap.set(
    el,
    forward
      ? { opacity, left: 0, right: 'auto', scaleX: 1 }
      : { opacity, left: 'auto', right: 0, scaleX: -1 },
  )
}

/**
 * 把除 `keep` 之外的所有图层收干净：隐藏、复位、并把层级压回 0。
 *
 * <p>单独抽出来是因为它有三个调用点（动效完成、打断上一次、数据变化），
 * 而"漏复位某一层"的表现很隐蔽 —— 那一层会在**下一次**切换时从错误的位置入场。</p>
 */
const settleAll = (keep: number): void => {
  if (!scope) return
  for (const [index, el] of slideRefs.value.entries()) {
    const slide = (el as HTMLElement | null) ?? null
    if (!slide) continue
    if (index === keep) {
      place(slide, 0, 1, 1)
      scope.gsap.set(slide, { zIndex: 2 })
    } else {
      place(slide, 0, 0, 1)
      scope.gsap.set(slide, { zIndex: 0 })
    }
    placeEdge(edgeEl(index), 0, 1)
  }
}

/**
 * 切换到第 index 张（带方向）。
 *
 * @param index 目标下标
 * @param direction 位移方向（正数表示"从右侧进入"）；不传则按 {@link signedStep} 自动判断
 */
const goTo = (index: number, direction?: number): void => {
  const total = count.value
  if (total === 0) return
  const target = ((index % total) + total) % total
  const previous = current.value

  // 同一张不重复播；动效进行中忽略新的手动切换（自动播放不会撞上，因为它在动效完成后才排期）
  if (target === previous) return
  if (animating) return

  const dirSign = (direction ?? signedStep(previous, target)) >= 0 ? 1 : -1

  // 减弱动效 / 动效不可用：直接换图，不位移不淡入
  if (!scope || scope.reduced) {
    current.value = target
    settleAll(target)
    return
  }

  animating = true
  const incoming = slideEl(target)
  const outgoing = slideEl(previous)
  const incomingEdge = edgeEl(target)
  const duration = DURATION.slide

  // 关键：**先确定起点再播**。`fromTo` 显式给出起止值，所以无论元素上一帧停在哪里，
  // 结果都是确定的 —— 这是"快速连点也不跑偏"的原因。
  place(incoming, 100 * dirSign, 1, 1)
  place(outgoing, 0, 1, 1)
  placeEdge(incomingEdge, 0, dirSign)

  // 层级：新图必须在旧图之上。用显式 z-index 而不是依赖 DOM 顺序 ——
  // DOM 顺序是固定的（按数组下标），而"谁在上面"要随切换方向变，
  // 否则从后往前切时新图会被旧图盖住、看起来像"没切换"。
  scope.gsap.set(incoming, { zIndex: 2 })
  scope.gsap.set(outgoing, { zIndex: 1 })

  const timeline = scope.gsap.timeline({
    onComplete: () => {
      animating = false
      // 收尾兜底：把所有层复位到确定状态（万一中途被打断，这里保证最终状态正确）
      settleAll(target)
    },
  })

  // —— 新图：全宽推进到位。⚠️ ease 用 `power2.out` 而不是 `back.out`，
  //    原因见文件头第 3 条：过于前置的缓动会让双图错位的窗口一闪而过，差分感就没了 ——
  // ⚠️ `opacity: 1` 必须写进 tween（起止都写），不能只依赖 place() 设的那一次：
  // 模板里绑了 `:class="{ 'is-active': ... }"`，`current` 一变 Vue 就重渲染，
  // 会把这一层的样式重算一遍。GSAP 在内联样式上、优先级更高，只要它**每帧都写**，
  // 就不会被 Vue 盖掉。之前这里只写 `xPercent`，结果新图整段动画都是 opacity 0 ——
  // 表现为"旧图滑走了、右边露一大片空白，最后新图啪地出现"。
  timeline.fromTo(
    incoming,
    { xPercent: 100 * dirSign, opacity: 1 },
    { xPercent: 0, opacity: 1, duration, ease: 'power2.out' },
    0,
  )

  // —— 旧图：同向只走一小段 + 缩小（退到后层）——
  timeline.fromTo(
    outgoing,
    { xPercent: 0, scale: 1, opacity: 1 },
    { xPercent: -OUTGOING_SHIFT * dirSign, scale: OUTGOING_SCALE, duration, ease: 'power2.inOut' },
    0,
  )

  // —— 旧图：**后段才淡出**。前 OUTGOING_HOLD 段保持不透明，
  //    这样中间帧里它是"被盖住"而不是"化掉"，差分感才成立 ——
  timeline.to(
    outgoing,
    { opacity: 0, duration: duration * (1 - OUTGOING_HOLD), ease: 'power2.in' },
    duration * OUTGOING_HOLD,
  )

  // —— 新图前缘投影：快速亮起、结束时收掉。这是"两个图层"读感的关键，
  //    没有它中间帧的接缝会被读成"一张图被裁了一块" ——
  if (incomingEdge) {
    timeline.fromTo(
      incomingEdge,
      { opacity: 0 },
      { opacity: EDGE_SHADOW_PEAK, duration: duration * 0.3, ease: 'power2.out' },
      0,
    )
    timeline.to(
      incomingEdge,
      { opacity: 0, duration: duration * 0.45, ease: 'power2.in' },
      duration * 0.55,
    )
  }

  activeTween = timeline
  current.value = target
}

// ============================================================
//  自动播放 + 进度条
// ============================================================

let timer: ReturnType<typeof setTimeout> | null = null
/** 暂停原因计数：悬停与拖拽都会暂停，用计数避免"一个恢复把另一个也放开了" */
let pauseCount = 0
/** 是否因悬停 / 拖拽而暂停 */
const paused = ref(false)
/** 进度条动画（把"还有多久换图"变成可见的填充） */
let progressTween: { kill: () => void } | null = null
/**
 * 组件是否已经卸载（`cleanup` 跑过）。
 *
 * <p>为什么必须有这个本地标记：`createAnimationScope` 是异步的，返回时组件可能已经卸载。
 * 那一刻 `cleanup()` 读到的 `scope` 还是 null（或已被路由兜底清理），它的 revert 是空操作；
 * 而 `scope.isReverted()` 同样拦不住 —— 路由兜底清理发生在**跳转那一刻**，
 * 作用域却是在 await 返回后才注册进去的，两者错开。只有这里能说明"我已经卸载了"。</p>
 */
let disposed = false

const clearTimer = (): void => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

/**
 * 重置进度条。
 *
 * <p>当前项从 0 涨到 100%（时长 = 自动播放间隔）；其它项立刻归零。
 * 不用 CSS transition 而是用 GSAP：它的进度需要与自动播放**同一个时间轴**，
 * 用 CSS 写死时长的话，一旦间隔改成动态值就会不同步。</p>
 */
const resetProgress = (): void => {
  progressTween?.kill()
  progressTween = null
  if (!scope) return

  for (const [index, el] of barRefs.value.entries()) {
    if (!el) continue
    if (index === current.value && autoplayDelay.value > 0 && !scope.reduced) {
      progressTween = scope.gsap.fromTo(
        el,
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: autoplayDelay.value / 1000, ease: 'none' },
      )
    } else {
      scope.gsap.killTweensOf(el)
      scope.gsap.set(el, { scaleX: 0, transformOrigin: 'left center' })
    }
  }
}

/** 排下一次自动切换（暂停中 / 后台标签页 / 减弱动效时不排） */
const scheduleNext = (): void => {
  clearTimer()
  if (autoplayDelay.value <= 0) return
  if (paused.value) return
  // 尊重系统级"减弱动态效果"：内容不该自己动起来
  if (scope?.reduced ?? prefersReducedMotion()) return
  // 后台标签页不排：既省 CPU，也避免切回来时"连跳好几张"
  if (!isPageVisible()) return

  timer = setTimeout(() => {
    goTo(current.value + 1, 1)
  }, autoplayDelay.value)
}

/** 暂停（悬停 / 拖拽开始 / 键盘聚焦） */
const pause = (): void => {
  pauseCount += 1
  if (pauseCount === 1) {
    paused.value = true
    clearTimer()
    progressTween?.kill()
  }
}

/** 恢复（悬停结束 / 拖拽结束 / 失焦） */
const resume = (): void => {
  pauseCount = Math.max(0, pauseCount - 1)
  if (pauseCount > 0) return
  paused.value = false
  // 从当前项重新计时：不"接着剩下的时间"，否则悬停一下再回来会立刻跳图
  resetProgress()
  scheduleNext()
}

/** 页面可见性变化：切回前台时重新排期 */
const onVisibilityChange = (): void => {
  if (isPageVisible()) {
    resetProgress()
    scheduleNext()
  } else {
    clearTimer()
    progressTween?.kill()
  }
}

// ============================================================
//  手动切换：指示点 / 键盘 / Pointer 手势
// ============================================================

/** 点指示点：方向按"最短步数"，让跳动看起来是连续的 */
const selectSlide = (index: number): void => {
  if (index === current.value) return
  goTo(index, signedStep(current.value, index))
}

/** 上一张 / 下一张（键盘与手势共用） */
const stepBy = (step: number): void => {
  if (!canLoop.value) return
  goTo(current.value + step, step)
}

/**
 * Pointer 手势。
 *
 * <p>用 Pointer Events 而不是 Touch Events：一套代码同时覆盖鼠标拖拽与触摸，
 * 而且配合 CSS 的 `touch-action: pan-y` 就能声明"横向归组件、纵向留给页面滚动" ——
 * 不需要 `preventDefault`。Touch Events 想阻止页面滚动就必须用非 passive 监听，
 * 那会让整页滚动都变成主线程处理，在长列表上明显掉帧。</p>
 */
const SWIPE_THRESHOLD = 40
let pointerStart: { x: number; y: number; id: number } | null = null
/** 手势是否已判定为横向滑动（判定为横向后才暂停自动播放，避免轻点也暂停） */
let horizontalDrag = false

const onPointerDown = (event: PointerEvent): void => {
  if (!canLoop.value) return
  pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId }
  horizontalDrag = false
}

const onPointerMove = (event: PointerEvent): void => {
  if (!pointerStart || event.pointerId !== pointerStart.id) return
  const dx = Math.abs(event.clientX - pointerStart.x)
  const dy = Math.abs(event.clientY - pointerStart.y)
  // 一旦确认是横向滑动就捕获指针：手指移出视口也还能收到 up 事件
  if (!horizontalDrag && dx > 10 && dx > dy) {
    horizontalDrag = true
    pause()
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }
}

const endPointer = (event: PointerEvent, cancelled: boolean): void => {
  if (!pointerStart || event.pointerId !== pointerStart.id) return
  const dx = event.clientX - pointerStart.x
  const wasHorizontal = horizontalDrag

  pointerStart = null
  horizontalDrag = false

  if (wasHorizontal) {
    ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)
    // 阈值 40px：小于它视为误触（移动端手指抖动很容易超过 10px）
    if (!cancelled && Math.abs(dx) >= SWIPE_THRESHOLD) {
      stepBy(dx < 0 ? 1 : -1)
    }
    resume()
  }
}

const onPointerUp = (event: PointerEvent): void => endPointer(event, false)
const onPointerCancel = (event: PointerEvent): void => endPointer(event, true)

/** 键盘：左右方向键切换（视口带 tabindex，聚焦后可用） */
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    stepBy(-1)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    stepBy(1)
  }
}

// ============================================================
//  生命周期
// ============================================================

/** 幂等清理：定时器 / 进度条 / 换图时间线 / 可见性监听 / GSAP 作用域 */
const cleanup = (): void => {
  disposed = true
  clearTimer()
  progressTween?.kill()
  progressTween = null
  activeTween?.kill()
  activeTween = null
  animating = false
  document.removeEventListener('visibilitychange', onVisibilityChange)
  scope?.revert()
  scope = null
}

onMounted(async () => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  const created = await createAnimationScope(viewport.value)
  /**
   * ⚠️ `await` 之后**不要**直接 `scope = created`。卸载时 `cleanup()` 读到的 `scope` 还是 null，
   * 它那次 revert 是空操作；要是再把新作用域赋回去，它就永远没人清理了 —— 而且下面三行会在
   * **已经卸载**的 DOM 上继续跑：3s 后 `scheduleNext` 的定时器触发 `goTo`，播一次看不见的换图，
   * 定时器本身也不受任何清理路径管辖（`clearTimer` 只在 cleanup 里调）。
   *
   * <p>所以先看两个失效迹象：本地卸载标记 `disposed`、作用域自报的 `isReverted()`
   * （它已被路由级兜底清理时同样是失效的）。命中就立刻 `revert()` 掉刚建的作用域 ——
   * 它已经把清理函数注册进路由兜底表，不撤销就会长期留在表里（`pendingCleanups` 非 0）。</p>
   */
  if (!created || disposed || created.isReverted()) {
    created?.revert()
    return
  }

  scope = created
  /**
   * 自动播放定时器也交给作用域管。
   *
   * <p>原来只有 `cleanup()` 会 `clearTimer()`，而清理有**两条**路径：组件卸载（cleanup）
   * 与路由级兜底 / keep-alive 的 `onDeactivated`（`scope.revert()`）。
   * 只挂前者的话，后一条路径下定时器会变成无主资源，仍然在已卸载的组件上排期换图。</p>
   */
  scope.addCleanup(clearTimer)
  settleAll(current.value)
  resetProgress()
  scheduleNext()
})

onBeforeUnmount(cleanup)

// 每次换图后收尾：进度条 + 下一次排期（挂在 watch 上，保证"减弱动效"的早退分支也走到）
watch(current, () => {
  resetProgress()
  scheduleNext()
})

// 数据变化（首屏图片到达 / 换了一批图）：回到第一张并重新开始
watch(
  () => props.data,
  () => {
    current.value = 0
    settleAll(0)
    resetProgress()
    scheduleNext()
  },
)
</script>

<template>
  <!--
    tabindex=0 让键盘用户能聚焦后用左右方向键切换；
    touch-action: pan-y —— 纵向滚动留给页面，横向手势归组件（见 onPointerMove 的说明）。
  -->
  <div
    :ref="setViewport"
    class="banner relative h-388px w-full overflow-hidden rounded-12px bg-surface-3 shadow-[0_6px_24px_-8px_rgba(25,35,43,0.18)] max-md:h-180px md:(min-w-0 flex-1)"
    role="group"
    :aria-label="ariaLabel"
    tabindex="0"
    style="touch-action: pan-y"
    @mouseenter="pause"
    @mouseleave="resume"
    @focusin="pause"
    @focusout="resume"
    @keydown="onKeydown"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
  >
    <!--
      图片层：绝对定位叠在一起，层级由 GSAP 按"谁是当前张"显式写入 z-index
      （见 goTo 里的说明：不能依赖 DOM 顺序，否则反向切换时新图会被旧图盖住）。
      首张之外的图片加 loading="lazy"，避免 3 张全尺寸横幅同时挤占首屏带宽。
    -->
    <div
      v-for="(img, index) in data"
      :key="`${index}-${img}`"
      :ref="bindRef(setSlide, index)"
      class="slide absolute inset-0 will-change-transform"
      :class="{ 'is-active': index === current }"
      :aria-hidden="index !== current"
    >
      <!-- draggable=false：<img> 默认是可拖拽元素，拖一下就变成浏览器的原生拖图
           （光标变成禁止符号、pointerup 也收不到），触摸滑动会被它打断 -->
      <img
        :src="img"
        alt=""
        draggable="false"
        class="h-full w-full select-none object-cover"
        :loading="index === 0 ? 'eager' : 'lazy'"
      />

      <!--
        前缘投影：贴在这一层的左边缘。新图向右推进时它正好落在新旧图的分界线上，
        把"硬边接缝"变成"有厚度的压盖" —— 差分效果里读得出"两层"的关键就是这个。
        用渐变而不是 box-shadow：box-shadow 每帧都要重绘，渐变只是一层贴图，纯 opacity 动画。
      -->
      <div :ref="bindRef(setEdge, index)" class="slide-edge" aria-hidden="true" />
    </div>

    <!-- 没有图片时保留占位高度，避免首屏布局塌陷 -->
    <div v-if="count === 0" class="h-388px w-full max-md:h-180px" />

    <!-- 底部渐变遮罩：让白色指示条在浅色图上也有对比度 -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 z-3 h-88px bg-gradient-to-t from-black/45 to-transparent"
      aria-hidden="true"
    />

    <!--
      左右切换按钮。
      ⚠️ 之前只有键盘左右键与触摸滑动，**没有可见按钮** —— 鼠标用户没有任何切换入口
      （触摸用户能滑、键盘用户能按键，但他们不行）。这是一个真实的可达性缺口，不只是"少个装饰"。

      只在悬停/聚焦时显示：常显会盖住横幅两侧的内容（这三张图的文案都在左侧）。
      触摸设备没有 hover，用 `@media (hover: none)` 常显，否则手机上等于没有按钮。
      键盘用户靠 `:focus-visible`（不能用 hover —— 那样键盘永远看不到它）。
    -->
    <button
      v-if="canLoop"
      type="button"
      class="nav-arrow nav-arrow--prev"
      :aria-label="t('banner.prev')"
      @click="stepBy(-1)"
    >
      <i class="pi pi-angle-left" aria-hidden="true" />
    </button>
    <button
      v-if="canLoop"
      type="button"
      class="nav-arrow nav-arrow--next"
      :aria-label="t('banner.next')"
      @click="stepBy(1)"
    >
      <i class="pi pi-angle-right" aria-hidden="true" />
    </button>

    <!--
      指示条：细长条 + 当前项有进度填充（比圆点更"现代"，也把剩余时间可视化了）。

      ⚠️ 当前项**同时用"变宽 + 变亮"两个信号**，不能只靠透明度。
      曾经只写 `bg-white/45` ↔ `bg-white/70`，在亮色横幅上根本分不出来 ——
      指示条只有 4px 高，35% 与 75% 的白肉眼几乎一样，用户直接反馈"点了不换色"。
      变宽（16px ↔ 34px）是**长度**上的差异，一眼就能看出来，这才是主信号；
      底色变化只是辅助。宽度用 `transition-all` 平滑过渡。
    -->
    <div
      v-if="count > 1"
      class="absolute bottom-16px left-50% z-4 flex -translate-x-50% items-center gap-6px max-md:bottom-10px"
    >
      <button
        v-for="(_, index) in data"
        :key="index"
        type="button"
        class="h-4px cursor-pointer overflow-hidden rounded-full border-none p-0 transition-all duration-300 max-md:h-3px"
        :class="
          index === current
            ? 'w-34px bg-white/40 max-md:w-26px'
            : 'w-16px bg-white/30 hover:bg-white/55 max-md:w-12px'
        "
        :aria-label="`${index + 1} / ${count}`"
        :aria-current="index === current"
        @click="selectSlide(index)"
      >
        <!-- 进度填充：scaleX 由 GSAP 逐帧推进（transform 不动 layout）；
              初始 0，挂载后由 resetProgress 用小动画涨到 1 -->
        <span
          :ref="bindRef(setBar, index)"
          class="block h-full w-full origin-left rounded-full bg-white"
          style="transform: scaleX(0)"
        />
      </button>
    </div>

    <!-- 序号徽标：右下角，纯装饰 -->
    <div
      v-if="count > 1"
      class="absolute right-14px bottom-12px z-4 rounded-full bg-black/35 px-10px py-3px text-12px leading-16px text-white backdrop-blur-4px max-md:right-8px max-md:bottom-8px"
      aria-hidden="true"
    >
      {{ current + 1 }} / {{ count }}
    </div>
  </div>
</template>

<style scoped>
/**
 * 前缘投影：贴在每张图的**左边缘**。
 *
 * 为什么默认贴左边缘：正向（新图从右进）时新图的"前缘"就是左边缘，
 * 投影落在这里正好压在新旧图的分界线上。
 * ⚠️ 反向切换（新图从左进）的前缘是**右**边缘，投影必须镜像过去 ——
 * 这件事由 JS 的 placeEdge() 用 `left/right + scaleX` 处理，**不要**只靠这里的静态样式。
 *
 * 宽度 72px：约等于 388px 高横幅的 1/5，太窄读不出"厚度"，太宽会把旧图压暗。
 */
/**
 * 左右切换按钮。
 *
 * 定位用 `translateY(-50%)` 而不是 `top: calc(50% - 20px)`：后者要跟着尺寸改，
 * 移动端把按钮缩小后就会偏心。
 */
.nav-arrow {
  position: absolute;
  top: 50%;
  z-index: 4;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: rgb(0 0 0 / 32%);
  color: #fff;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transform: translateY(-50%);
  transition:
    opacity 0.25s ease,
    background-color 0.25s ease;
}

.nav-arrow--prev {
  left: 12px;
}

.nav-arrow--next {
  right: 12px;
}

/* 悬停横幅或按钮本身聚焦时出现（键盘可达性靠 :focus-visible） */
.banner:hover .nav-arrow,
.nav-arrow:focus-visible {
  opacity: 1;
}

.nav-arrow:hover {
  background: rgb(0 0 0 / 55%);
}

/**
 * 触摸设备没有 hover：必须常显，否则手机上等于没有切换按钮。
 * 用媒体特性判断而不是 UA —— 带触摸屏的笔记本既匹配这个又支持 hover，
 * 那种设备上常显也不碍事。
 */
@media (hover: none) {
  .nav-arrow {
    opacity: 1;
  }
}

@media (max-width: 768px) {
  .nav-arrow {
    width: 32px;
    height: 32px;
    font-size: 16px;
  }

  .nav-arrow--prev {
    left: 8px;
  }

  .nav-arrow--next {
    right: 8px;
  }
}

/**
 * 每张图的**默认**状态：隐藏、压在最底层。
 *
 * 这是"GSAP 还没接管"时的兜底（首帧、以及减弱动效/动效不可用的路径）。
 * ⚠️ 这里只用**类**、不要在模板上写 `:style` 绑 opacity / z-index ——
 * 那会与 GSAP 抢同一批属性：`current` 一变 Vue 重渲染就把 GSAP 刚写的值覆盖回去，
 * 表现为"新图整段动画都不可见"。动效属性只能有一个归属者，这里是 GSAP。
 * 类选择器权重低于内联样式，所以 GSAP 一旦写入就自然接管。
 */
.slide {
  opacity: 0;
  z-index: 0;
}

/** 当前张（无 GSAP 时靠它显示；有 GSAP 时被内联样式覆盖，不冲突） */
.slide.is-active {
  opacity: 1;
  z-index: 2;
}

.slide-edge {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 72px;
  pointer-events: none;
  opacity: 0;
  background: linear-gradient(
    to right,
    rgb(0 0 0 / 34%) 0%,
    rgb(0 0 0 / 18%) 35%,
    rgb(0 0 0 / 0%) 100%
  );
}

/**
 * 高度（388px 桌面 / 180px 移动端）刻意写在模板的 UnoCSS 类里（`h-388px max-md:h-180px`），
 * **不要**挪到这个 style 块：
 *
 *   · 388px 是与老项目一致的视觉基线：首页"分类侧栏 + 轮播"两栏等高，侧栏
 *     （ClassCategory / SkeletonCategorySide）也是 388px —— 改这里必须同时改侧栏；
 *   · 而 scoped 样式会编译成 `.banner[data-v-xxx]`（两个选择器的权重），
 *     它一旦声明 height，就会**压过** `max-md:h-180px` 这种单类名工具类，
 *     移动端会静默地保持桌面高度（图被拉成 388px 高，首屏一大块全是横幅）。
 *     工具类之间权重相同、按断点生效，才是"三档断点"该有的写法。
 */
.banner:focus-visible {
  outline: 2px solid var(--color-main);
  outline-offset: 2px;
}

/**
 * 尊重系统级"减弱动态效果"：这里只关掉 `will-change`
 * （动效本身在 JS 里已经整个跳过，元素直接落在 CSS 终态）。
 */
@media (prefers-reduced-motion: reduce) {
  .will-change-transform {
    will-change: auto;
  }
}
</style>
