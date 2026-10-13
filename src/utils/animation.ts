/**
 * GSAP 动效基础设施（**本文件是项目里唯一注册 GSAP 插件的地方**）。
 *
 * <p>为什么要有这一层，而不是在页面里直接 `import gsap from 'gsap'`：</p>
 * <ol>
 *   <li><b>插件只注册一次</b>。`ScrollTrigger` 是全局单例：重复 `registerPlugin` 不会报错，
 *       但每个页面各自 `import 'gsap/ScrollTrigger'` 会让它被打进多个 chunk。
 *       收口在一处，将来换插件（如 `Flip`）也只改这里。</li>
 *   <li><b>资源清理必须集中做</b>。GSAP 最常踩的坑不是"动效不好看"，而是
 *       **路由切走后 tween / ScrollTrigger 还在跑**：滚动时它会继续写已卸载的 DOM，
 *       表现为页面莫名抖动，同时旧监听一直挂在 `window` 上造成泄漏。
 *       这里用 `gsap.context()` 把一次注册创建的所有动画、触发器收进同一个作用域，
 *       `revert()` 一次性清干净（连内联样式一起还原）；外面再加一张兜底表 + 路由钩子，
 *       见 {@link onRouteCleanup}。</li>
 *   <li><b>无障碍硬要求</b>。`prefers-reduced-motion: reduce` 是系统级开关（前庭功能障碍用户），
 *       必须"关掉位移、保留终态"。散在各处打补丁迟早漏一处，所以判断收在
 *       {@link prefersReducedMotion} 里，由各个 composable 统一读取。</li>
 *   <li><b>测试环境要能跑</b>。单测在 jsdom 里跑，没有布局引擎，ScrollTrigger 会报警告甚至抛错。
 *       {@link loadGsap} 在加载失败时返回 null，业务代码零判断（动效失败不能让页面白屏）。</li>
 * </ol>
 *
 * <p><b>性能约定（写新动效时必须遵守）</b>：只动 `transform` 与 `opacity`
 * （合成层属性，浏览器不需要重排重绘）。<b>不要</b>动 `width` / `height` / `top` / `left` / `margin`
 * —— 那些每帧都会触发 layout。也<b>不要</b>为了"流畅"给一堆元素挂 `will-change`：
 * 它会把元素提升为独立图层并常驻显存，滥用比不用更慢；这里只在交互态（hover / 按压缩放）
 * 交给 CSS 的 `transition` 处理，滚动入场这类一次性动画不需要它。</p>
 */

/** GSAP 实例类型（取自包自身的类型定义，避免手写一份会漂移的接口） */
export type Gsap = typeof import('gsap').gsap

/** 时长常量：整个站点的动效节奏统一从这里取，避免各页面 0.2s / 0.4s 混着用 */
export const DURATION = {
  /** 微交互（按钮反馈、hover 收尾） */
  micro: 0.15,
  /** 常规入场（单个元素的淡入上移） */
  enter: 0.5,
  /** 轮播换图 */
  slide: 0.75,
  /** 数字滚动 */
  count: 0.9,
} as const

/** 缓动常量。`power2.out` 是"快进慢出"，现代 UI 的默认手感；不要用 `linear`（像机械运动） */
export const EASE = {
  out: 'power2.out',
  inOut: 'power2.inOut',
  slide: 'power3.inOut',
} as const

// ============================================================
//  插件注册（懒加载，只做一次）
// ============================================================

/** 已注册的 GSAP 实例 */
let gsapLib: Gsap | null = null
/**
 * ScrollTrigger 的类引用。
 *
 * <p>单独存一份，是因为 `refresh()` / `getAll()` 是**静态方法**，而 gsap 的类型声明里
 * `ScrollTrigger` 是一个全局 class、并没有挂在 `gsap` 命名空间上
 * （`gsap.ScrollTrigger` 在类型层面不存在，见 `gsap/types/scroll-trigger.d.ts`）。
 * 用变量接住它，比到处写 `as` 断言清楚。</p>
 */
let scrollTriggerLib: typeof ScrollTrigger | null = null
/** 是否已经尝试过加载：失败（如 jsdom）后不再重试，避免每次调用都去动态 import 一次 */
let gsapLoadFailed = false

/**
 * 取 GSAP 实例（按需动态加载 + 注册 ScrollTrigger）。
 *
 * <p>用动态 `import()` 而不是顶层静态 import，有两个实际好处：</p>
 * <ul>
 *   <li>单测（jsdom）里不会因为加载 ScrollTrigger 而炸掉 —— 页面组件能在测试里正常挂载；</li>
 *   <li>GSAP 不进首屏包，走异步 chunk（动效本来就晚于首屏渲染）。</li>
 * </ul>
 *
 * @returns GSAP 实例；环境不支持时返回 null，调用方直接跳过动画（元素保持 CSS 终态）
 */
export const loadGsap = async (): Promise<Gsap | null> => {
  if (gsapLib) return gsapLib
  if (gsapLoadFailed || typeof window === 'undefined' || typeof document === 'undefined') {
    gsapLoadFailed = true
    return null
  }

  try {
    const [core, scrollTrigger] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
    // 注册是幂等的：重复调用只是把同一个插件塞进同一张表
    core.gsap.registerPlugin(scrollTrigger.ScrollTrigger)
    gsapLib = core.gsap
    // 静态方法（refresh / getAll）只在这个类上，单独存一份引用（见 scrollTriggerLib 的说明）
    scrollTriggerLib = scrollTrigger.ScrollTrigger
    return gsapLib
  } catch {
    // 加载失败（离线、产物被裁剪、jsdom…）：标记一下，后续调用直接走"不动画"分支。
    // 刻意不往上抛异常 —— 动效失败绝不能让页面白屏。
    gsapLoadFailed = true
    return null
  }
}

// ============================================================
//  reduced-motion（无障碍）
// ============================================================

/** 系统级「减弱动态效果」媒体查询 */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * 当前是否要求减弱动效。
 *
 * <p>每次都现查、不做缓存：用户在系统设置里改了开关之后不刷新页面也应当立刻生效；
 * 这个查询只在动画**创建时**被读一次，不在每帧里，代价可以忽略。</p>
 */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(REDUCED_MOTION_QUERY).matches

/**
 * 页面是否可见。用于自动播放：后台标签页里不该继续轮播
 * （既浪费 CPU，用户切回来也是"莫名其妙跳到第 N 张"的割裂感）。
 */
export const isPageVisible = (): boolean =>
  typeof document === 'undefined' || document.visibilityState !== 'hidden'

// ============================================================
//  资源清理：作用域 + 路由级兜底表
// ============================================================

/**
 * 待清理的回调。
 *
 * <p>为什么要有一张**模块级**的表：`gsap.context().revert()` 依赖组件真的执行到卸载钩子，
 * 而极端情况下（`setup` 还没跑完组件就被卸载、或 `await` 期间路由已经切走）
 * 那个 revert 可能永远不会被调用。这张表让 {@link runRouteCleanups} 在任何一次路由跳转后
 * 都能把上一页遗留的动画清干净 —— 属于"宁可多清一次"的防御，
 * 清理本身是幂等的（`Tween.kill()` / `ScrollTrigger.kill()` 对已销毁对象是空操作）。</p>
 */
const routeCleanups = new Set<() => void>()

/**
 * 注册一个"离开当前路由时必须执行"的清理函数。
 *
 * @returns 取消注册的函数（动画正常在组件卸载时清掉后调用它，避免表里堆积已失效的引用）
 */
export const onRouteCleanup = (cleanup: () => void): (() => void) => {
  routeCleanups.add(cleanup)
  return () => routeCleanups.delete(cleanup)
}

/** 执行并清空全部待清理项（由路由钩子调用；单测里也可直接调用） */
export const runRouteCleanups = (): void => {
  // 先快照再遍历：清理函数自己会调 onRouteCleanup 的注销（删除当前项），
  // 直接遍历原 Set 在删除元素时行为不稳定
  for (const cleanup of Array.from(routeCleanups)) {
    try {
      cleanup()
    } catch {
      // 清理失败不能影响导航本身
    }
  }
  routeCleanups.clear()
}

/**
 * 一个动画的"注册 + 清理"句柄。
 *
 * <p>调用方拿到它只有两件事要做：把创建的 tween / 触发器交给 {@link AnimationScope.track}，
 * 在组件卸载时调用 {@link AnimationScope.revert}。</p>
 */
export interface AnimationScope {
  /** GSAP 实例（一定存在，否则 createAnimationScope 会返回 null） */
  gsap: Gsap
  /** 作用域根元素 */
  root: Element
  /** 是否处于"减弱动效"模式（各 composable 据此跳过位移） */
  reduced: boolean
  /** 把动画对象挂进作用域（`revert()` 时会 kill 它们） */
  track: (target: { kill: () => void } | null | undefined) => void
  /** 把自定义清理函数挂进作用域（计时器、事件监听等） */
  addCleanup: (cleanup: () => void) => void
  /** 立即清理（幂等）：kill 全部动画 + 撤销全部 ScrollTrigger + 还原内联样式 */
  revert: () => void
  /**
   * 作用域是否已经被清理过。
   *
   * <p>为什么需要它：`revert()` 不只由持有者调用 —— 还有两条"外部路径"：
   * 路由跳转时的兜底清理（{@link runRouteCleanups}）、以及 keep-alive 的 `onDeactivated`。
   * 这两种情况下持有者手里的 scope 已经失效，如果继续往里面 `track()` 动画，
   * 那些 tween 就再也无人清理了（正是我们要避免的泄漏）。持有人在用之前问一下这个。</p>
   */
  isReverted: () => boolean
}

/**
 * 创建一个动画作用域。
 *
 * <p>内部是 `gsap.context(fn, root)`：context 会记录 `fn` 执行期间创建的所有 tween 与
 * ScrollTrigger，`revert()` 时一并销毁，**并把动画留下的内联样式还原**（这一点很关键：
 * 否则 `transform: translateY(0px)` 这类残留会让元素在"再次进入视口"时错位）。</p>
 *
 * @returns 环境不支持动效时返回 null，调用方直接 return（元素保持 CSS 终态）
 */
export const createAnimationScope = async (
  root: Element | null | undefined,
): Promise<AnimationScope | null> => {
  if (!root) return null
  const gsap = await loadGsap()
  if (!gsap) return null

  // 装上"路由跳转 → 清理上一页动画"的兜底钩子。
  // 放在这里而不是 main.ts：本文件是动画的唯一入口，谁创建动画谁负责把兜底挂上，
  // 不会出现"某个入口忘了调 setupAnimationRouterHooks"的漏网情况（内部有单例标记，重复调用无害）。
  setupAnimationRouterHooks()

  const tracked: { kill: () => void }[] = []
  const cleanups = new Set<() => void>()
  let done = false

  // keepAlive=false：这个空 context 只用来持有作用域根，具体动画由 track() 追加进去
  const context = gsap.context(() => {}, root)

  const unregister = onRouteCleanup(() => revert())

  // 用函数声明：unregister 在下面才赋值，但 revert 只会在赋值之后被调用
  const revert = (): void => {
    if (done) return
    done = true

    for (const target of tracked) {
      try {
        target.kill()
      } catch {
        // 单个动画 kill 失败不影响其余清理
      }
    }
    tracked.length = 0

    // context.revert() 会撤销 root 内部所有 ScrollTrigger 与内联样式
    context.revert()

    for (const cleanup of cleanups) {
      try {
        cleanup()
      } catch {
        // 同上
      }
    }
    cleanups.clear()
    unregister()
  }

  return {
    gsap,
    root,
    reduced: prefersReducedMotion(),
    track: (target) => {
      if (target) tracked.push(target)
    },
    addCleanup: (cleanup) => cleanups.add(cleanup),
    revert,
    isReverted: () => done,
  }
}

// ============================================================
//  通用动效原语
// ============================================================

/** 入场动效参数 */
export interface EnterOptions {
  /** 起始纵向偏移（px）。0 表示只淡入不位移（减弱动效模式下强制为 0） */
  y?: number
  /** 时长（秒） */
  duration?: number
  /** 延迟（秒） */
  delay?: number
  /** 缓动 */
  ease?: string
  /** 起始缩放（1 表示不缩放）；卡片类可以用 0.98 做很轻的"推进"感 */
  scale?: number
  /** 起始不透明度 */
  opacity?: number
}

/** 错峰入场参数 */
export interface StaggerOptions extends EnterOptions {
  /** 每个元素之间的间隔（秒）。0.06~0.1 最自然，别超过 0.15（会显得拖沓） */
  stagger?: number
  /**
   * ScrollTrigger 触发点：元素顶部到达视口高度的百分比（1 = 视口底边）。
   *
   * <p>⚠️ 默认值是 **1（视口底边）而不是 0.85**：小于 1 时，落在视口最下方那一段
   * （例如 900px 高的屏幕上 765~900px 之间的元素）虽然**已经能被用户看见**，
   * 却仍在"未触发"状态 —— 因为动画的起始态是 `opacity: 0` + `visibility: hidden`，
   * 用户看到的就是"视口下方突然缺了一块，滚一下才冒出来"。
   * 首页与课程列表的首屏卡片正好落在这个区间，所以这里取最保守的"越过视口底边才播"：
   * 元素只要在视口里就一定已经播完，绝不会被动画吃掉。</p>
   */
  startAt?: number
  /** 播完是否反向（默认 false：往回滚不重播，这是"网页"不是"幻灯片"） */
  reverse?: boolean
}

/**
 * 单元素的淡入上移（**不挂 ScrollTrigger**，立即执行）。
 *
 * <p>用于"已经在视口内"的元素（如 Banner 里的文字覆盖层）：这种场景挂 ScrollTrigger
 * 反而会先闪一下原样再跳到起点。</p>
 *
 * <p>减弱动效时不创建动画，元素保持 CSS 终态 —— 这里**不需要**手动写终态样式，
 * 因为只做 `from` 不做 `to`：元素本来就在最终位置上。</p>
 */
export const fadeInUp = (
  gsap: Gsap,
  target: Element,
  options: EnterOptions = {},
  reduced = false,
): gsap.core.Tween | null => {
  if (reduced || !target) return null
  return gsap.from(target, {
    autoAlpha: options.opacity ?? 0,
    y: options.y ?? 24,
    scale: options.scale ?? 1,
    duration: options.duration ?? DURATION.enter,
    delay: options.delay ?? 0,
    ease: options.ease ?? EASE.out,
    // 只动 transform / opacity：两者都能走合成层，不触发 layout
    clearProps: 'transform,visibility',
  })
}

/**
 * 列表错峰入场（配合 ScrollTrigger，进入视口才播）。
 *
 * <p>为什么必须用 ScrollTrigger 而不是挂载时直接播：首屏之外的区块挂载时还在视口下方，
 * 直接播等于"用户滚到时动画早演完了"。</p>
 *
 * <p><b>只对调用时已存在的元素建立动画</b>：无限加载追加的元素需要在数据变化后再调一次，
 * 由调用方（`useStaggerReveal`）用 `data-reveal-done` 标记区分"还没播过的"。放在这里
 * 是因为"判断谁已经播过"依赖动画实现细节，不该漏给每个页面各写一遍。</p>
 */
export const fadeInStagger = (
  gsap: Gsap,
  targets: Element | Element[],
  trigger: Element | null,
  options: StaggerOptions = {},
  reduced = false,
): gsap.core.Timeline | null => {
  const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean)
  if (reduced || list.length === 0) return null

  const timeline = gsap.timeline({
    scrollTrigger: {
      // 触发参照物默认取第一个元素：调用方传的是同一区块内的兄弟节点
      trigger: (trigger ?? list[0]) as gsap.DOMTarget,
      // 默认从"元素顶边越过视口底边"开始（见 StaggerOptions.startAt 的说明）：
      // 这是唯一能保证"只要用户看得见，就一定是已经播完的状态"的取值
      start: `top ${Math.round((options.startAt ?? 1) * 100)}%`,
      toggleActions: options.reverse === true ? 'play none none reverse' : 'play none none none',
    },
  })

  timeline.from(list, {
    autoAlpha: options.opacity ?? 0,
    y: options.y ?? 28,
    scale: options.scale ?? 1,
    duration: options.duration ?? DURATION.enter,
    delay: options.delay ?? 0,
    ease: options.ease ?? EASE.out,
    stagger: options.stagger ?? 0.07,
    // 元素很多时（无限加载追加）总时长不至于拖太久
    overwrite: 'auto',
    // ⚠️ `visibility` 必须一起清掉：`autoAlpha` 会把 `visibility: hidden` 写进内联样式
    // （opacity 为 0 时"顺便"让元素不可交互），而 `clearProps` 只清 transform 的话，
    // **动画播完元素仍然是 hidden 的** —— 页面上表现为"卡片全都看不见，但布局高度正常"，
    // 是这套动效里最难查的一类故障。清掉内联值后元素回到继承值（可见）。
    clearProps: 'transform,visibility',
    onComplete: () => {
      // 播完打标：后续增量注册时跳过这些元素，避免"滚动回来又淡入一次"。
      // （标记其实在建时间线时就打上了，这里只是保证动画被打断也不会重复入列）
      for (const el of list) (el as HTMLElement).dataset.revealDone = '1'
    },
  })

  // 立刻打标：这批元素的动画**已经排上**了。
  //
  // 为什么不能只等 onComplete：接口是分段回来的（首页三个推荐位各自独立请求），
  // 第二批数据到达时，第一批的动画很可能还在播（0.5s + stagger）。此时元素上还没有
  // done 标记，`collect()` 会把它们**再收一遍**，于是同一个元素被两条 `from` 时间线
  // 同时补间 —— 后一条会把前一条 kill 掉，并把它那一刻的"半透明 + hidden"当成终态记录下来。
  for (const el of list) (el as HTMLElement).dataset.revealDone = '1'

  return timeline
}

/** 元素是否已经播过入场动效 */
export const hasRevealed = (el: Element): boolean => (el as HTMLElement).dataset.revealDone === '1'

/**
 * 数字滚动（工作台 / 统计类数字）。
 *
 * <p>实现要点：GSAP 补间的是一个**普通对象**（`{ value: from }`），在 `onUpdate` 里把当前值
 * 写回 DOM —— 不要补间 CSS 属性来表达数字，那既没有语义也会误伤样式。</p>
 *
 * <p>减弱动效模式下**直接写入终值**（不做动画但结果一致）：这比"什么都不做"更安全，
 * 因为调用方通常靠这个函数的 setter 写初值。</p>
 *
 * @param setter 把当前数值写进 DOM 的回调（格式由调用方决定，这里不引入 i18n）
 * @returns 停止函数（幂等；组件卸载 / 值变化时都必须调用）
 */
export const countUp = (
  gsap: Gsap,
  value: number,
  setter: (current: number) => void,
  options: { from?: number; duration?: number; decimals?: number } = {},
  reduced = false,
): (() => void) => {
  const target = Number.isFinite(value) ? value : 0
  const decimals = options.decimals ?? 0

  if (reduced) {
    setter(target)
    return () => {}
  }

  const holder = { value: options.from ?? 0 }
  const tween = gsap.to(holder, {
    value: target,
    duration: options.duration ?? DURATION.count,
    ease: EASE.out,
    onUpdate: () => setter(Number(holder.value.toFixed(decimals))),
    // 结束回调写"精确目标值"：上面的 toFixed 只服务于中间帧的显示
    onComplete: () => setter(target),
  })

  return () => {
    // kill 之后 onComplete 不再触发，所以这里补一次终值 ——
    // 否则"动画播到一半卸载"会让数字停在中间值（残留的错误数字比没有动效更糟）
    tween.kill()
    setter(target)
  }
}

/**
 * 运行时动画资源快照。
 *
 * <p>存在的意义只有一个：让"动画有没有泄漏"这件事**可断言**。
 * GSAP 的 tween / ScrollTrigger 都是模块级单例里的对象，页面上看不见也摸不着 ——
 * 不暴露一个读数，"卸载时 kill 掉了"就永远只能靠肉眼观察（而肉眼只能看到已经出问题的鬼畜动效）。
 * e2e 用它做回归：从带动效的页面跳到不带动效的页面后，这几个数必须回到 0。</p>
 *
 * <p>刻意<b>不</b>把它做成常规 API 暴露给业务：它只服务于"证明清理干净了"这一件事，
 * 由下面的 dev-only 钩子挂到 window 上给 e2e 用（生产构建里整段被摇掉）。</p>
 */
export interface AnimationStats {
  /** 仍存活的 ScrollTrigger 数量（清理干净时应当为 0） */
  scrollTriggers: number
  /** 全局时间线上仍在跑的 tween / timeline 数量 */
  activeTweens: number
  /** 路由级兜底表里还没执行的清理项数量（清理干净时应当为 0） */
  pendingCleanups: number
}

/** 读取当前的动画资源快照（见 {@link AnimationStats}） */
export const getAnimationStats = (): AnimationStats => ({
  scrollTriggers: scrollTriggerLib?.getAll().length ?? 0,
  activeTweens: (gsapLib?.globalTimeline.getChildren(false, true, true) ?? []).filter((animation) =>
    animation.isActive(),
  ).length,
  pendingCleanups: routeCleanups.size,
})

/**
 * 刷新 ScrollTrigger 的全部位置缓存。
 *
 * <p>什么时候需要它：**列表内容变化之后**。ScrollTrigger 在创建时缓存了各触发点的
 * 页面偏移，无限加载追加了一批卡片、或骨架屏换成真实内容导致高度变化时，
 * 缓存的偏移就错了 —— 表现是"某块内容滚过去了却没有动效"。
 * 这里做防抖合并：连续追加数据只刷一次。</p>
 */
let refreshTimer: ReturnType<typeof setTimeout> | null = null

export const refreshScrollTriggers = (): void => {
  if (typeof window === 'undefined') return
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    refreshTimer = null
    scrollTriggerLib?.refresh()
  }, 120)
}

// ============================================================
//  路由钩子：清理上一页 + 刷新偏移缓存
// ============================================================

/** 是否已经挂过路由钩子（模块级单例，避免热更新后挂两次） */
let routerHooked = false

/**
 * 把"路由跳转 → 清理上一页遗留动画"接到 vue-router 上。
 *
 * <p><b>为什么必须做这件事</b>：`gsap.context().revert()` 只在组件真的执行到卸载钩子时才跑。
 * 一旦漏掉，残留的 ScrollTrigger 会在下一次滚动时对已经卸载的 DOM 写入 ——
 * 表现就是"路由切走了页面还在抖"的鬼畜动效，同时旧监听一直挂在 `window` 上造成泄漏。
 * 组件的 `onBeforeUnmount` 是第一道防线，这里是第二道（兜底）：哪怕某个组件忘了清理，
 * 路由一切就走 {@link runRouteCleanups}。</p>
 *
 * <p><b>为什么用动态 import 而不是静态 import</b>：`@/router` 依赖
 * `virtual:generated-layouts` 这类虚拟模块（见 `@/utils/request` 的同款注释），
 * 静态引进来会让**任何 import 这个工具文件的单测**都因为虚拟模块解析失败而崩。
 * 动态 import 既断开了静态依赖链，又能让 `import.meta.env.SSR` 下自然跳过。</p>
 *
 * <p>在 `main.ts` 里调用一次即可；重复调用是安全的（内部有单例标记）。
 * 本项目没有改 `main.ts`（那是别人的改动范围），而是由 {@link createAnimationScope}
 * 在第一次创建作用域时顺手挂上 —— 效果相同，且不会漏。</p>
 */
export const setupAnimationRouterHooks = (): void => {
  if (routerHooked || typeof window === 'undefined') return
  routerHooked = true

  void (async () => {
    try {
      const { default: router } = await import('@/router')
      router.afterEach(() => {
        // 1. 清掉上一页遗留的 tween / ScrollTrigger（幂等，且带 try/catch）
        runRouteCleanups()
        // 2. 新页面首屏 DOM 到位后刷新偏移缓存。
        //    scrollBehavior 的"回顶部"是平滑滚动，页面高度判断需要等它落定；
        //    refreshScrollTriggers 内部已经做了 120ms 防抖。
        refreshScrollTriggers()
      })
    } catch {
      // 测试环境（虚拟模块不可解析）或 SSR：没有路由钩子也能正常工作 ——
      // 组件自己的 onBeforeUnmount 仍然是主清理路径。
    }
  })()
}

// ============================================================
//  dev-only：把动画资源读数暴露给 e2e
// ============================================================

/** dev 钩子的全局声明（生产构建里不会用到） */
declare global {
  interface Window {
    /** 见 {@link getAnimationStats}；仅 dev 环境存在 */
    __tjxtAnimationStats?: () => AnimationStats
  }
}

/**
 * 为什么要把读数挂到 window 上：e2e 需要一个"从页面内部问一句"的入口。
 *
 * <p>试过 `import('/src/utils/animation.ts')`（Vite dev 的原生 ESM）：开发服务器会给
 * 模块 URL 挂上 HMR 时间戳（`?t=…`），页面里加载过的地址和这个字面量对不上，
 * 于是拿到的是**另一个模块实例** —— 读出来永远是 0，测试变成假绿。</p>
 *
 * <p>`import.meta.env.DEV` 在生产构建里被替换成 `false`，整段代码会被摇掉，
 * 所以生产包里没有这个后门。</p>
 */
if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__tjxtAnimationStats = getAnimationStats
}
