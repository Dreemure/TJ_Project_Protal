/**
 * 列表错峰入场（进入视口时逐个淡入上移）。
 *
 * <p>解决的问题：接口数据是异步到达的，所以"动画要建在哪些元素上"在挂载时并不确定。
 * 这里把两件事收在一处：</p>
 * <ol>
 *   <li><b>首屏</b>：元素随数据渲染出来后才建立 ScrollTrigger（早于数据建动画会挂在空节点上）；</li>
 *   <li><b>增量</b>：无限加载 / 切换分类后追加的元素，只给"还没播过"的补动画
 *       （靠 GSAP 侧的 `data-reveal-done` 标记），避免已经看过的卡片再淡入一次。</li>
 * </ol>
 *
 * <p><b>清理</b>：作用域随组件卸载整体 revert（见 `@/utils/animation` 的 `createAnimationScope`），
 * 另外还有一层路由级兜底 —— 这是防止"路由切走后残留 ScrollTrigger 导致鬼畜动效"的关键。</p>
 */

import {
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  nextTick,
  ref,
  watch,
  type Ref,
} from 'vue'

import {
  createAnimationScope,
  fadeInStagger,
  hasRevealed,
  refreshScrollTriggers,
  type AnimationScope,
  type StaggerOptions,
} from '@/utils/animation'

/** 列表项选择器（相对作用域根元素） */
export type RevealSelector = string

export interface UseStaggerRevealOptions extends StaggerOptions {
  /**
   * 是否等 `nextTick` 再找元素。
   *
   * <p>默认 true。数据变化 → DOM 更新发生在下一个 tick，watch 里立刻查询会拿到旧节点。</p>
   */
  waitTick?: boolean
  /**
   * 作用域根元素由页面传入（通常是包住列表那层 `container`）。
   *
   * <p>传 null 时整段动效直接跳过：页面在骨架屏阶段还没渲染出容器是正常情况。</p>
   */
  root: Ref<Element | null | undefined>
  /**
   * 数据源（只用来当"变化信号"）。
   *
   * <p>动画本身是通过 DOM 选择器找元素的，不依赖数据内容 —— 这样组件把数据渲染成什么结构
   * 都不用改这里，只要结构里带上了 `itemSelector` 的类名。</p>
   */
  source: Ref<unknown>
}

export interface UseStaggerRevealReturn {
  /** 作用域根元素（模板 ref 直接用页面自己的那个，这里不做代理） */
  ready: Ref<boolean>
  /** 手动触发一次（例如弹窗打开后对新出现的元素补动画） */
  reveal: () => Promise<void>
}

/**
 * @param itemSelector 列表项选择器，如 `'[data-reveal-item]'`
 * @param options 入场参数（y / stagger / duration / startAt …）
 */
export const useStaggerReveal = (
  itemSelector: RevealSelector,
  options: UseStaggerRevealOptions,
): UseStaggerRevealReturn => {
  /** 作用域句柄；只在 mounted 之后创建（SSR / 单测里根本不会创建） */
  let scope: AnimationScope | null = null
  let disposed = false
  const ready = ref(false)

  /**
   * 找出"还没播过"的元素。
   *
   * <p>为什么用 `data-reveal-done` 而不是维护一个 Set：无限加载会把元素反复挂载 / 卸载
   * （v-for 的 key 变化），Set 里的引用会失效并逐渐变大；打在 DOM 上的标记随元素一起消失，
   * 天然与生命周期对齐。</p>
   */
  const collect = (): Element[] => {
    const root = options.root.value
    if (!root) return []
    return [...root.querySelectorAll(itemSelector)].filter((el) => !hasRevealed(el))
  }

  const reveal = async (): Promise<void> => {
    if (disposed) return
    if (options.waitTick !== false) await nextTick()
    if (disposed) return

    // 源数据变化 = 列表内容变了 = 页面高度变了（骨架屏换成真实内容、无限加载追加、区块出现）。
    // ScrollTrigger 缓存的是**创建时刻**的页面偏移，不刷新就会出现"某块内容滚过去了
    // 却没有播动效"的哑火区块，所以每次增量注册前都安排一次刷新（内部已做 120ms 防抖）。
    refreshScrollTriggers()

    // 作用域可能已被**外部**清理（路由兜底清理 / keep-alive 离开），此时必须重建：
    // 继续往一个已 revert 的 context 里加动画，那些 tween 将无人回收
    if (scope?.isReverted()) scope = null

    // 延迟创建作用域：mounted 之前 root 还没渲染出来；创建后一直复用同一个 context
    if (!scope) {
      scope = await createAnimationScope(options.root.value)
      if (!scope) return
    }
    if (disposed) return

    const targets = collect()
    if (targets.length === 0) return

    // 触发参照物取**本批第一个元素**，而不是 `root`。
    // 为什么：root 是"从哪儿找元素"的查询范围（常常是整页容器），它的顶部在页面开头，
    // `top 85%` 这个起点早就被滚过去了 —— 于是后面每一批追加的元素都会在**视口外**
    // 把动画播完，用户滚到那里时只看到一堆"已经在那儿"的卡片，动效等于白做。
    // 用本批第一个元素当参照，才是真正的"进入视口再播"。
    const timeline = fadeInStagger(scope.gsap, targets, targets[0] ?? null, options, scope.reduced)
    scope.track(timeline)
  }

  watch(
    () => options.source.value,
    () => {
      void reveal()
    },
    { deep: false },
  )

  onMounted(() => {
    ready.value = true
    void reveal()
  })

  /**
   * 第二道清理：keep-alive 缓存的页面。
   *
   * <p>被缓存的组件**不会**触发 `onBeforeUnmount`，所以必须单独处理 ——
   * 否则页面进缓存后，它的 ScrollTrigger 依然挂在全局滚动监听上，
   * 用户在别的页面滚动时，这些触发器会按旧偏移量执行，表现为"莫名其妙的抖动"。</p>
   *
   * <p>同时清掉 `data-reveal-done` 标记：作用域已经没了，标记也必须失效，
   * 否则重新激活时所有元素都会被判定为"已经播过"而全部跳过。</p>
   */
  onDeactivated(() => {
    scope?.revert()
    scope = null
    const root = options.root.value
    if (!root) return
    for (const el of root.querySelectorAll(`${itemSelector}[data-reveal-done]`)) {
      delete (el as HTMLElement).dataset.revealDone
    }
  })

  /** 从缓存恢复：元素还在，重新建作用域并重播一次（内联样式已被 revert 还原，不会错位） */
  onActivated(() => {
    void reveal()
  })

  /** 第一道（主）清理：组件真正卸载 */
  onBeforeUnmount(() => {
    disposed = true
    // 作用域 revert 会 kill 掉全部 tween 与 ScrollTrigger，并撤销元素上的内联样式
    scope?.revert()
    scope = null
  })

  return { ready, reveal }
}
