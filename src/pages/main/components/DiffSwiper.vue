<script setup lang="ts">
/**
 * 差分图轮播（B 站首页那种"切图时前后两张反向错位"的横幅）。
 *
 * <h3>什么叫差分图效果</h3>
 * <p>普通轮播是"上一张原地消失、下一张原地出现"（淡入淡出），层次感为零。
 * 这里让**两张图同时动、但速度与方向不同**：</p>
 * <ul>
 *   <li>上一张反向撤出：位移 `-18%` + 缩小到 `0.94` + 淡出 —— 像被推远；</li>
 *   <li>下一张从**同一侧**推进：位移从 `±100%` 收到 0，
 *       用 `power3.inOut` 的固有形状做出"先冲进来再稳住"的错位感；</li>
 *   <li>两者在 0.75s 内完成，旧图淡出比新图位移更快，视觉上就是"新图压着旧图上来"。</li>
 * </ul>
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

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

const setViewport = (el: Element | null): void => {
  viewport.value = el
}
const setSlide = (el: Element | null, index: number): void => {
  slideRefs.value[index] = el
}
const setBar = (el: Element | null, index: number): void => {
  barRefs.value[index] = el
}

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
    return
  }

  animating = true
  const incoming = slideEl(target)
  const outgoing = slideEl(previous)

  // 关键：**先确定起点再播**。`fromTo` 显式给出起止值，所以无论元素上一帧停在哪里，
  // 结果都是确定的 —— 这是"快速连点也不跑偏"的原因。
  place(incoming, 100 * dirSign, 0, 1)
  place(outgoing, 0, 1, 1)

  const timeline = scope.gsap.timeline({
    defaults: { ease: 'power3.inOut' },
    onComplete: () => {
      animating = false
      // 收尾兜底：新图必须落在正位（万一中途被打断，这里保证最终状态正确）
      place(incoming, 0, 1, 1)
      place(outgoing, 0, 1, 1)
      slideRefs.value.forEach((el, i) => {
        if (i !== target) scope?.gsap.set(el, { opacity: 0 })
      })
    },
  })

  // 新图：从 ±100% 推进到 0
  timeline.fromTo(
    incoming,
    { xPercent: 100 * dirSign, opacity: 1, scale: 1 },
    { xPercent: 0, duration: DURATION.slide },
    0,
  )

  // 旧图：反向撤出 + 缩小 + 淡出。位移只有 18%（远小于新图的 100%）——
  // 速度差就是"差分 / 错位"的来源；方向相反，层次感才成立。
  timeline.fromTo(
    outgoing,
    { xPercent: 0, opacity: 1, scale: 1 },
    { xPercent: -18 * dirSign, opacity: 0, scale: 0.94, duration: DURATION.slide * 0.8 },
    0,
  )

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
  scope = await createAnimationScope(viewport.value)
  // await 期间组件可能已经被卸载：此时 scope 已被 cleanup 之外的路径置空，直接退出
  if (!scope) return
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
    for (const [index, el] of slideRefs.value.entries()) {
      place((el as HTMLElement | null) ?? null, 0, index === 0 ? 1 : 0, 1)
    }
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
      图片层：绝对定位叠在一起，只有当前张 opacity 为 1，位移由 GSAP 逐帧写 transform。
      层叠顺序交给 DOM 顺序（后写的在上面）而不是 z-index —— 省掉一套需要同步维护的层级数字。
      首张之外的图片加 loading="lazy"，避免 3 张全尺寸横幅同时挤占首屏带宽。
    -->
    <div
      v-for="(img, index) in data"
      :key="`${index}-${img}`"
      :ref="(el) => setSlide(el as Element | null, index)"
      class="absolute inset-0"
      :style="{ opacity: index === 0 ? 1 : 0 }"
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
    </div>

    <!-- 没有图片时保留占位高度，避免首屏布局塌陷 -->
    <div v-if="count === 0" class="h-388px w-full max-md:h-180px" />

    <!-- 底部渐变遮罩：让白色指示条在浅色图上也有对比度 -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 h-88px bg-gradient-to-t from-black/45 to-transparent"
      aria-hidden="true"
    />

    <!-- 指示条：细长条 + 当前项有进度填充（比圆点更"现代"，也把剩余时间可视化了） -->
    <div
      v-if="count > 1"
      class="absolute bottom-16px left-50% z-2 flex -translate-x-50% items-center gap-6px max-md:bottom-10px"
    >
      <button
        v-for="(_, index) in data"
        :key="index"
        type="button"
        class="h-4px w-28px cursor-pointer overflow-hidden rounded-full border-none bg-white/45 p-0 transition-colors duration-300 max-md:w-18px"
        :class="index === current ? 'bg-white/70' : 'hover:bg-white/65'"
        :aria-label="`${index + 1} / ${count}`"
        :aria-current="index === current"
        @click="selectSlide(index)"
      >
        <!-- 进度填充：scaleX 由 GSAP 逐帧推进（transform 不动 layout）；
             初始 0，挂载后由 resetProgress 用小动画涨到 1 -->
        <span
          :ref="(el) => setBar(el as Element | null, index)"
          class="block h-full w-full origin-left rounded-full bg-white"
          style="transform: scaleX(0)"
        />
      </button>
    </div>

    <!-- 序号徽标：右下角，纯装饰 -->
    <div
      v-if="count > 1"
      class="absolute right-14px bottom-12px z-2 rounded-full bg-black/35 px-10px py-3px text-12px leading-16px text-white backdrop-blur-4px max-md:right-8px max-md:bottom-8px"
      aria-hidden="true"
    >
      {{ current + 1 }} / {{ count }}
    </div>
  </div>
</template>

<style scoped>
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
</style>
