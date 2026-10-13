/**
 * 无限加载（滚到接近底部自动请求下一批）。
 *
 * <p>这个 composable 只负责"分页状态机"，不碰任何 DOM 结构：视口监听、底部哨兵、
 * 加载 / 到底 / 失败三种底部提示由 `@/components/InfiniteList.vue` 负责。
 * 分开是因为"状态机"要被单测覆盖、也要能被别的列表页复用，而底部 UI 是纯展示。</p>
 *
 * <h3>四个必须处理的边界（缺一个都会出线上问题）</h3>
 * <ol>
 *   <li><b>并发保护</b>：`IntersectionObserver` 在快速滚动时会连续回调，同一页被请求两次
 *       就会把数据插两遍（表现为列表里出现重复卡片）。这里用 `loadingMore` 标志 +
 *       `IntersectionObserver` 只在"进入"时触发，双保险。</li>
 *   <li><b>最后一页</b>：必须由 `total` / `pages` 判定出"没有更多了"，
 *       否则哨兵永远可见 → 永远转圈（看起来像卡死，实际上是请求已经全发完了）。</li>
 *   <li><b>失败重试</b>：请求失败与"没有更多"是**两种状态**，不能都归到"到底"。
 *       失败要保留 `canRetry`，让底部出现"重新加载"按钮。</li>
 *   <li><b>切分类 / 排序要重置</b>：只把 `pageNo` 改回 1 而保留已加载数据，
 *       新旧两批数据会混在同一个列表里。另外用 `requestId` 丢弃"过期响应"——
 *       切分类时上一批请求可能还在路上，回来晚了一步就会把旧数据插到新列表里。</li>
 * </ol>
 *
 * <p><b>为什么用 `IntersectionObserver` 而不是监听 `scroll`</b>：scroll 回调在每一帧都可能
 * 触发，里面要做 `getBoundingClientRect()`（强制同步布局），在长列表上直接掉帧；
 * `IntersectionObserver` 由浏览器在合成阶段判断，回调次数与"是否越过阈值"成正比。</p>
 *
 * <p><b>"要不要连锁加载"的口径</b>：判据只有一条 —— <b>哨兵是否还在视口里</b>。
 * 哨兵还看得见就说明列表没铺满一屏，继续取下一页；看不见了就停，等用户滚动。
 * 刻意<b>不做</b>"到达后必须等哨兵离开视口一次才允许再取"的闸门：那种写法在
 * "一页数据不足以把哨兵推出视口"时（超长屏 / 每页条数很少 / 后端返回条数偏少）会**永久卡死**
 * —— 哨兵一直可见、却因为没有离开过视口而不再加载，用户看到的是一个没有转圈、
 * 也没有"没有更多了"的假死列表。连锁加载本身是有界的：每批数据都会把哨兵往下推，
 * 推不动了（后端其实没数据了）会由 {@link UseInfiniteScrollReturn.finished} 收口。
 */

import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** 后端分页返回结构（与 `@/api/types` 的 `PageDTO<T>` 同形，这里只依赖用到的三个字段） */
export interface InfinitePage<T> {
  list?: T[]
  total?: number
  pages?: number
}

/** 分页请求参数（与 `@/api/types` 的 `PageQuery` 同形） */
export interface InfiniteQuery {
  pageNo: number
  pageSize: number
}

/** 请求失败时的错误信息（用于底部提示，展示后端给的 msg 而不是干巴巴的"失败了"） */
export interface InfiniteError {
  message?: string
}

export interface UseInfiniteScrollOptions<T, P extends InfiniteQuery> {
  /** 取一页数据。参数里的 `pageNo` 已由本 composable 算好，调用方只管发请求 */
  request: (params: P) => Promise<InfinitePage<T> | undefined>
  /**
   * 页大小。
   *
   * <p>固定值而不是 `Ref`：改页大小等价于换了一个列表，调用方应当通过
   * {@link UseInfiniteScrollReturn.reset} 重建，而不是中途换尺寸（页码会错位）。</p>
   */
  pageSize?: number
  /**
   * 除分页外的查询条件（分类 / 排序 / 关键词…）。
   *
   * <p>用 getter 而不是普通对象：调用方通常持有 `reactive` / `ref` 的参数对象，
   * 每次请求时现取才能拿到最新值。</p>
   */
  getQuery?: () => Partial<P>
  /**
   * 文案里的"页大小"与"是否还能继续"都依赖它。
   *
   * <p>不传也能工作（后端没给 total 时退化成"用返回条数判断是否到底"），
   * 但给了才能准确显示"共 N 条"。</p>
   */
  total?: Ref<number | undefined>
  /**
   * 重置信号：值变化时清空已加载数据并从第 1 页重来。
   *
   * <p>由调用方传一个 computed（如 `computed(() => \`${categoryId}|${sortBy}\`)`），
   * 这样"什么算换了一批数据"由页面定义，composable 不需要知道业务语义。</p>
   */
  resetKey?: Ref<string | number>
  /** 首屏是否自动加载（默认 true） */
  immediate?: boolean
}

export interface UseInfiniteScrollReturn<T> {
  /** 已累积加载到的全部数据 */
  list: Ref<T[]>
  /** 首屏加载中（骨架屏用这个，**不要**用 loadingMore） */
  loading: Ref<boolean>
  /** 追加加载中（底部转圈用这个） */
  loadingMore: Ref<boolean>
  /** 失败信息；null 表示当前没有待重试的失败 */
  error: Ref<InfiniteError | null>
  /** 已经到底（没有更多了） */
  finished: Ref<boolean>
  /** 是否处于空结果（首屏加载完且一条都没有） */
  isEmpty: Ref<boolean>
  /** 当前页码 */
  pageNo: Ref<number>
  /**
   * 后端给的总条数（`PageDTO.total`）。
   *
   * <p>由 composable 统一维护而不是让页面自己算：页面拿到的是 `PageDTO`，
   * 但只有 composable 知道"这是第几页的请求"，让它顺手记下来最不容易出错。
   * 后端没返回时是 0。</p>
   */
  total: Ref<number>
  /** 加载下一批（重复调用安全：加载中 / 到底 / 失败待重试时直接返回 false） */
  loadMore: () => Promise<boolean>
  /** 失败后重试（等价于再调一次 loadMore，但语义更清楚） */
  retry: () => Promise<boolean>
  /** 清空并重新从第 1 页加载 */
  reset: () => Promise<boolean>
  /**
   * 内部绑定给根元素的 ref（**必须绑**）：它的滚动容器被当作 `IntersectionObserver` 的 root，
   * 这样即使以后把列表放进弹窗 / 可滚动面板里也能正确工作；页面级滚动时它等价于视口。
   */
  rootRef: Ref<Element | null>
  /**
   * 绑定给底部哨兵的 ref（**必须绑**）。
   *
   * <p>也可以不绑而是把哨兵放在根元素里最后一个子节点上，但那要求调用方严格保证 DOM 结构；
   * 显式绑定更不容易写错。</p>
   */
  sentinelRef: Ref<Element | null>
  /**
   * 根元素挂载回调。
   *
   * <p>存在的意义：把 ref 透传给**子组件里的 DOM 元素**时，子组件不能给只读 prop 赋值，
   * 只能回调。`InfiniteList` 用的就是这两个回调（`:ref="(el) => setRoot?.(el)"`）。</p>
   */
  setRoot: (el: Element | null) => void
  /** 哨兵挂载回调（同上） */
  setSentinel: (el: Element | null) => void
}

/** 默认页大小：与课程列表栅格（桌面 4 列）对齐，12 条正好铺满 3 行且不会让首屏请求过重 */
export const DEFAULT_PAGE_SIZE = 12

/**
 * @param options 见 {@link UseInfiniteScrollOptions}
 */
export const useInfiniteScroll = <T, P extends InfiniteQuery>(
  options: UseInfiniteScrollOptions<T, P>,
): UseInfiniteScrollReturn<T> => {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE

  const list = ref([]) as Ref<T[]>
  const loading = ref(false)
  const loadingMore = ref(false)
  const error = ref<InfiniteError | null>(null)
  const finished = ref(false)
  const isEmpty = ref(false)
  const pageNo = ref(0)
  const total = ref(0)

  const rootRef = ref<Element | null>(null)
  const sentinelRef = ref<Element | null>(null)

  /**
   * 请求序号。
   *
   * <p>"切分类时上一批请求还在路上"是这类页面最隐蔽的 bug：旧响应回来后会把旧数据
   * 追加到新列表里，看起来像"分类筛选没生效"。每次加载自增一次并记下当时的序号，
   * 响应回来时对不上就**整包丢弃**（连 loading 状态都不改，因为那份 loading 已经属于旧请求）。</p>
   */
  let requestSeq = 0
  /** 组件是否已卸载：卸载后不再改状态、不再发请求 */
  let disposed = false
  /** 哨兵当前是否在视口内（用于"加载完成后哨兵仍然可见就继续加载"） */
  const intersecting = ref(false)

  /** 组装请求参数：分页字段由这里算，业务字段由调用方给 */
  const buildParams = (nextPage: number): P =>
    ({ ...options.getQuery?.(), pageNo: nextPage, pageSize }) as P

  /** 计算是否已经到底：优先后端给的 pages / total，缺失时退回"返回条数不足一页" */
  const isLastPage = (page: InfinitePage<T>, nextPage: number, returned: number): boolean => {
    const total = Number(page.total ?? options.total?.value ?? 0)
    const pages = Number(page.pages ?? 0)
    if (pages > 0) return nextPage >= pages
    if (total > 0) return nextPage * pageSize >= total
    // 后端两个都没给：只能按"这一页没满"推断，这也是最常见的兜底约定
    return returned < pageSize
  }

  /**
   * 加载下一页（首屏也走它）。
   *
   * @param resetFirst 是否先清空已加载数据（切换分类 / 排序时为 true）
   * @param force 重置场景专用：跳过"正在加载"的并发保护。
   *   <p>为什么重置要能插队：用户连点两个分类时，第一个请求还在路上，
   *   如果被并发保护挡掉，第二个分类就永远加载不出来（页面停在第一个分类的数据上）。
   *   插队是安全的 —— 旧请求的 `seq` 已经过期，回来会被整包丢弃。</p>
   * @returns 是否真的发起了请求（用于测试与调用方判断"这次调用是不是被并发保护挡掉了"）
   */
  const load = async (resetFirst: boolean, force = false): Promise<boolean> => {
    if (disposed) return false
    // 并发保护之一：正在加载直接返回（追加加载绝不插队，否则同一页会被插入两次）。
    // ⚠️ 重置场景（force=true）不受这条约束：用户连点两个分类时，第一个请求还在路上，
    //    如果被挡掉，第二个分类就永远加载不出来。插队是安全的 —— 旧请求的 seq 已过期，
    //    回来会被整包丢弃（见下面的 seq !== requestSeq 判断）。
    if (!force && (loading.value || loadingMore.value)) return false
    // 并发保护之二：已经有失败没处理完就直接返回 —— 观察者（滚动到底）不该自动重发，
    // 否则后端挂掉时会形成请求风暴。**用户手动重试不受这条约束**：
    // retry() 会先把这个标记清掉再调 load()（早先没清，导致"重新加载"按钮点了没反应）。
    if (!force && error.value) return false
    if (!resetFirst && finished.value) return false

    const nextPage = resetFirst ? 1 : pageNo.value + 1
    const seq = ++requestSeq

    if (resetFirst) {
      list.value = []
      finished.value = false
      error.value = null
      isEmpty.value = false
      pageNo.value = 0
      total.value = 0
      loading.value = true
      // 上一批的"追加加载中"要一起清掉：它的 seq 已经过期，回来时不会再改状态
      // （见下面的 seq !== requestSeq 判断），不清就会一直显示底部转圈
      loadingMore.value = false
    } else {
      // 先清掉上一轮的失败，否则下面失败赋值时看不出"是新失败还是旧失败"
      error.value = null
      // 首屏（pageNo 还是 0，比如第 1 页失败后点重试）走页面级骨架屏；
      // 已经有数据的追加加载才用底部转圈 —— 两者的"加载中"提示位置不同
      const firstPage = pageNo.value === 0
      loading.value = firstPage
      loadingMore.value = !firstPage
    }

    try {
      const page = await options.request(buildParams(nextPage))
      // 过期响应：期间发生过 reset（或组件已卸载），整包丢弃
      if (disposed || seq !== requestSeq) return false

      const items = page?.list ?? []
      list.value = nextPage === 1 ? items : [...list.value, ...items]
      pageNo.value = nextPage
      // total 只在第一页（或重置后）重新取：后续页的 total 是同一个值，
      // 但如果后端在分页过程中新增了数据，用最新的也无妨 —— 取 max 更保守
      const pageTotal = Number(page?.total ?? 0)
      total.value = nextPage === 1 ? pageTotal : Math.max(total.value, pageTotal)
      finished.value = isLastPage(page ?? {}, nextPage, items.length)
      // 空结果只在第一页且一条都没有时才成立（第 3 页为空说明后端分页有空洞，不算空列表）
      isEmpty.value = nextPage === 1 && items.length === 0
      return true
    } catch (err) {
      if (disposed || seq !== requestSeq) return false
      // 失败**不改变** pageNo：重试时还是这一页，不会漏页也不会重复
      error.value = { message: (err as { message?: string } | undefined)?.message }
      return false
    } finally {
      // 过期请求（被 reset 插队）不再改状态：那份 loading 已经属于新请求了
      if (!disposed && seq === requestSeq) {
        loading.value = false
        loadingMore.value = false
      }
    }
  }

  const loadMore = (): Promise<boolean> => load(false)
  /**
   * 失败后重试。
   *
   * <p>⚠️ 必须**先清掉失败标记**再走正常加载：`load()` 里有一条"有失败就不要再发请求"的闸门
   * （防止后端挂掉时观察者自动重发形成请求风暴），它同样会挡住用户点击 ——
   * 早先这里直接 `load(false)`，"重新加载"按钮点了没有任何反应，是这一块最隐蔽的 bug。</p>
   */
  const retry = async (): Promise<boolean> => {
    error.value = null
    return load(false)
  }
  const reset = (): Promise<boolean> => load(true, true)

  // ============================================================
  //  IntersectionObserver：监听底部哨兵
  // ============================================================
  let observer: IntersectionObserver | null = null

  const disconnectObserver = (): void => {
    observer?.disconnect()
    observer = null
  }

  /**
   * 解析 `IntersectionObserver` 的 `root`。
   *
   * <p><b>为什么不能直接把根元素当 root</b>：一旦给 observer 传了 root，
   * 可见性判断就变成"哨兵矩形 ∩ root 矩形" —— 而 root 自己也在文档流里，
   * 页面向下滚动时它的矩形同步上移，两者的**相对位置永远不变**，
   * 于是 `isIntersecting` 恒为 true：既观察不到"接近底部"，还会让首屏多加载一批后停住。</p>
   *
   * <p>只有当根元素**本身就是滚动容器**（`overflow-y` 为 auto/scroll）时，用 root 才有意义 ——
   * 那是"列表被放进弹窗 / 可滚动面板"的场景。页面级滚动时返回 null，
   * `IntersectionObserver` 会退回以**视口**为参照，这正是我们要的语义。</p>
   */
  const resolveObserverRoot = (el: Element | null): Element | null => {
    if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
      return null
    }
    try {
      const { overflowY } = window.getComputedStyle(el)
      return /auto|scroll|overlay/.test(overflowY) ? el : null
    } catch {
      // 取不到计算样式（极老的浏览器 / 元素已脱离文档）：退回视口语义
      return null
    }
  }

  /**
   * 建立 / 重建哨兵观察。
   *
   * <p><b>一个已知且可接受的边界</b>：`IntersectionObserver` 只在**相交状态发生变化**时回调。
   * 如果用户按 End 键、或把滚动条一把拖到底，哨兵会从"视口下方"直接跳到"视口上方"，
   * 前后两次采样都是"不相交"，这次跳跃不会产生回调 —— 本次不加载。
   * 但这不是死局：用户往回滚一点、哨兵重新进入视口时立刻就会触发。
   * 想彻底消除它就得监听 scroll（每帧读布局，正是这里要避免的），
   * 权衡下来不值得 —— 用户跳到列表下方时看到的是页面其余部分，而不是一个"卡住的列表"。</p>
   */
  const observe = (): void => {
    const sentinel = sentinelRef.value
    if (!sentinel || typeof IntersectionObserver === 'undefined') return

    disconnectObserver()
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (entry) intersecting.value = entry.isIntersecting
      },
      {
        root: resolveObserverRoot(rootRef.value),
        // 提前 240px 触发：按 250px 高的卡片算，约等于"还有半屏就开始取下一页"，
        // 用户滚到底时数据通常已经到了，不会看到转圈
        rootMargin: '0px 0px 240px 0px',
        threshold: 0,
      },
    )
    observer.observe(sentinel)
  }

  /**
   * 是否应该继续加载。
   *
   * <p>判断条件放在这里而不是 observer 回调里，是为了同时支持两种场景：</p>
   * <ul>
   *   <li><b>哨兵一直可见</b>：首屏只有 3 条数据时哨兵本来就在视口里，
   *       `IntersectionObserver` 不会再触发第二次回调，只在回调里加载就永远看不到第 2 页；</li>
   *   <li><b>加载状态变化</b>：追加完成后必须重新评估一次 —— 这时才叫"这一批取完了"，
   *       如果哨兵仍在视口内（列表还没铺满）就继续取下一批。</li>
   * </ul>
   */
  const shouldAutoLoad = (): boolean => {
    if (disposed) return false
    if (!intersecting.value) return false
    if (loading.value || loadingMore.value) return false
    // 失败后不自动重发：必须由用户点"重新加载"（否则后端挂掉时会形成请求风暴）
    if (error.value) return false
    if (finished.value) return false
    return true
  }

  /**
   * 把"该加载了"这件事排到下一帧。
   *
   * <p>用 rAF 是为了把同一帧内的多次触发合并成一次（observer 回调 + 数据变化可能同时满足条件）。</p>
   *
   * <p>但不能**只**依赖 rAF：浏览器在页面不可见（切到别的标签页、被别的窗口完全遮住）时
   * 会暂停 `requestAnimationFrame`，此时哪怕观察者已经报了"到底了"，回调也永远不会跑 ——
   * 表现是"切回来发现列表停在一半，不动一下就不继续加载"。所以再挂一个定时器兜底，
   * 谁先到谁执行，另一个取消（合并逻辑本身是幂等的：`shouldAutoLoad` 会挡住重复触发）。</p>
   */
  let rafId = 0
  let pendingTimer: ReturnType<typeof setTimeout> | null = null

  const flushAutoLoad = (): void => {
    rafId = 0
    if (pendingTimer) {
      clearTimeout(pendingTimer)
      pendingTimer = null
    }
    // 二次确认：等待期间状态可能又变了（用户切了分类、上一批已经到底…）
    if (!shouldAutoLoad()) return
    void loadMore()
  }

  const scheduleAutoLoad = (): void => {
    if (rafId || pendingTimer) return
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(flushAutoLoad)
    }
    pendingTimer = setTimeout(flushAutoLoad, 150)
  }

  // 状态一变就重新评估"要不要继续加载"。这里刻意不做成 scroll 监听：
  // 它只在"哨兵可见性 / 加载状态"变化时才会评估，频率与滚动无关。
  watch(
    [intersecting, loading, loadingMore, finished, error, pageNo],
    () => {
      if (shouldAutoLoad()) scheduleAutoLoad()
    },
    { flush: 'post' },
  )

  // 哨兵出现（首屏渲染 / v-if 重新挂载）后建立监听
  watch(
    sentinelRef,
    (el) => {
      if (el) observe()
      else disconnectObserver()
    },
    { flush: 'post' },
  )

  /**
   * 元素挂载回调。
   *
   * <p>写入 ref 之后必须**手动触发一次评估**：`watch(sentinelRef)` 是响应式的，
   * 但页面里 `v-if` 控制的列表在首屏可能就是"元素一开始就在视口内"的状态，
   * 只等 `IntersectionObserver` 的首次回调（异步）会让首屏多等一拍。
   * 这里挂载即评估，语义是"结构变了，看看要不要继续加载"。</p>
   */
  const setRoot = (el: Element | null): void => {
    rootRef.value = el
  }
  const setSentinel = (el: Element | null): void => {
    sentinelRef.value = el
    if (el) observe()
    else disconnectObserver()
  }

  // 首屏加载：有 resetKey 时也在这里发（此时 resetKey 的 watch 尚未触发），
  // 之后分类 / 排序变化由下面的 watch 负责重置重载。
  if (options.immediate !== false) {
    void load(true, true)
  }

  // 重置信号：分类 / 排序变化 → 清空已加载数据并从第 1 页重来
  if (options.resetKey) {
    watch(options.resetKey, () => {
      void reset()
    })
  }

  onBeforeUnmount(() => {
    disposed = true
    disconnectObserver()
    // rAF 与兜底定时器都要取消：否则组件卸载后回调还会跑一次（虽然 shouldAutoLoad 会拦住，
    // 但"卸载后还在排期"本身就是泄漏的味道）
    if (rafId) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId)
      rafId = 0
    }
    if (pendingTimer) {
      clearTimeout(pendingTimer)
      pendingTimer = null
    }
  })

  return {
    list,
    loading,
    loadingMore,
    error,
    finished,
    isEmpty,
    pageNo,
    total,
    loadMore,
    retry,
    reset,
    rootRef,
    sentinelRef,
    setRoot,
    setSentinel,
  }
}

/** 便捷派生：是否应该显示"没有更多了"（空列表时不显示，否则会出现"暂无数据"+"没有更多"双提示） */
export const showNoMore = (finished: Ref<boolean>, list: Ref<unknown[]>): boolean =>
  finished.value && list.value.length > 0

/** 便捷派生（响应式版本，模板里用） */
export const useNoMore = (finished: Ref<boolean>, list: Ref<unknown[]>): Ref<boolean> =>
  computed(() => showNoMore(finished, list))
