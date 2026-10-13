<script setup lang="ts">
/**
 * 无限加载列表容器。
 *
 * <p>只做"底部这一块"的展示与哨兵挂载，**不自己取数**：分页状态机在
 * `@/composables/useInfiniteScroll` 里（可被单测覆盖、也能给别的列表页复用），
 * 页面把它的返回值原样透传进来即可：</p>
 *
 * <pre>
 * const infinite = useInfiniteScroll({ request: (p) =&gt; classSeach(p).then(unwrapData), resetKey })
 * &lt;InfiniteList v-bind="infinite"&gt;
 *   &lt;template #default="{ list }"&gt;…&lt;/template&gt;
 * &lt;/InfiniteList&gt;
 * </pre>
 *
 * <h3>四种底部状态，视觉上必须能分开</h3>
 * <ul>
 *   <li><b>加载中</b>：转圈 + "加载中…"（首屏加载走骨架屏，不在这里）；</li>
 *   <li><b>没有更多了</b>：一条分隔线 + 文案。<b>不能一直转圈</b> —— 那是"看起来卡死"；</li>
 *   <li><b>加载失败</b>：文案 + "重新加载"按钮。<b>与"没有更多"是两种状态</b>，
 *       混在一起用户会以为真的没数据了；</li>
 *   <li><b>空列表</b>：不显示"没有更多了"（空状态由页面的 Empty 组件负责，
 *       这里再出现一行"没有更多了"是双重提示）；但**失败提示照常显示** ——
 *       第一页就失败时列表本来就是空的，那正是最需要重试入口的时候。</li>
 * </ul>
 *
 * <p>无障碍：状态区带 `role="status"` + `aria-live="polite"`，让屏幕阅读器在
 * "加载完成 / 已到底"时朗读一次，而不是只靠视觉。</p>
 */
import { computed } from 'vue'

import type { InfiniteError } from '@/composables/useInfiniteScroll'
import { useI18n } from '@/locales'

/** 页面把 `useInfiniteScroll()` 的返回值整包 v-bind 进来，这里只声明用到的字段 */
const props = withDefaults(
  defineProps<{
    /** 已累积的数据（这里只用它判断"要不要显示底部提示"，渲染完全交给默认插槽） */
    list?: unknown[]
    /** 首屏加载中 */
    loading?: boolean
    /** 追加加载中 */
    loadingMore?: boolean
    /** 已到底 */
    finished?: boolean
    /** 失败信息；非空时显示重试入口 */
    error?: InfiniteError | null
    /** 一页多少条（预留：将来要显示"已加载 N 条"时用得上，现在不渲染） */
    pageSize?: number
    /**
     * 根元素挂载回调（来自 `useInfiniteScroll().setRoot`）。
     *
     * <p>用回调而不是"子组件直接给 prop 赋值"：prop 是只读的，
     * 子组件里 `:ref="(el) => (rootRef = el)"` 会直接报 "Cannot assign to read only property"。
     * 回调写法则天然单向：子组件只负责"元素出现了就通知你"。</p>
     */
    setRoot?: (el: Element | null) => void
    /** 底部哨兵挂载回调（来自 `useInfiniteScroll().setSentinel`） */
    setSentinel?: (el: Element | null) => void
  }>(),
  {
    list: () => [],
    loading: false,
    loadingMore: false,
    finished: false,
    error: null,
    pageSize: 0,
    setRoot: undefined,
    setSentinel: undefined,
  },
)

/** 抛出：重试（由页面接到 `infinite.retry`） */
const emit = defineEmits<{ (e: 'retry'): void }>()

const { t } = useI18n()

/** 空列表时不显示"没有更多了"（否则会出现"暂无数据"+"没有更多"双提示） */
const hasItems = computed(() => props.list.length > 0)
/** "没有更多了"：必须**有数据**且已经到底 */
const showNoMore = computed(() => props.finished && hasItems.value && !props.loading)
/**
 * 失败提示。
 *
 * <p>**不要求列表里有数据**：第一页就失败时（后端刚挂、断网），列表是空的，
 * 正是最需要"重新加载"入口的时候 —— 早先要求 `hasItems` 会让首屏失败变成
 * 一块什么都没有的空白（既没有空状态文案、也没有重试按钮），用户只能刷新页面。</p>
 */
const showError = computed(() => Boolean(props.error) && !props.loading && !props.loadingMore)

const errorText = computed(() => props.error?.message || t('list.loadFailed'))
</script>

<template>
  <!-- 根元素：IntersectionObserver 以它为滚动容器（页面级滚动时等价于视口） -->
  <div :ref="(el) => setRoot?.(el as Element | null)" class="w-full">
    <!-- 列表内容：由页面完全决定渲染成什么 -->
    <slot :list="list" />

    <!-- 底部状态区 -->
    <div
      class="flex min-h-56px flex-col items-center justify-center py-16px text-13px text-ink-3"
      role="status"
      aria-live="polite"
    >
      <!-- 追加加载中：小转圈 + 文案。这里刻意不用整块骨架屏 ——
           骨架屏会让已经加载出来的内容发生位移，而无限加载要求"追加不跳动" -->
      <div v-if="loadingMore" class="flex items-center gap-8px">
        <i
          class="pi pi-spinner animate-spin text-16px text-main motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span>{{ t('list.loadingMore') }}</span>
      </div>

      <!-- 失败：与"没有更多"分开，给明确的重新加载入口 -->
      <div v-else-if="showError" class="flex flex-col items-center gap-8px">
        <span class="text-ink-2">{{ errorText }}</span>
        <button
          type="button"
          class="cursor-pointer rounded-full border border-solid border-surface-4 bg-white px-16px py-5px text-13px text-main transition-colors duration-200 hover:(border-main bg-[#F2F8FF]) active:scale-98 motion-reduce:transition-none"
          @click="emit('retry')"
        >
          {{ t('list.reload') }}
        </button>
      </div>

      <!-- 没有更多了：细线 + 文案，视觉上收尾 -->
      <div v-else-if="showNoMore" class="flex w-full items-center gap-12px px-20px">
        <i class="h-1px flex-1 bg-surface-3" aria-hidden="true" />
        <span class="shrink-0">{{ t('list.noMore') }}</span>
        <i class="h-1px flex-1 bg-surface-3" aria-hidden="true" />
      </div>

      <!-- 哨兵：始终渲染（不随状态 v-if 掉），否则"到底后哨兵消失"会让
           重新筛选时再也等不到可见性变化 -->
      <div
        :ref="(el) => setSentinel?.(el as Element | null)"
        class="h-1px w-full"
        aria-hidden="true"
      />
    </div>
  </div>
</template>
