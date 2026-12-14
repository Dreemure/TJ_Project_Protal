<script setup lang="ts">
/**
 * 头部搜索框（复合下拉）。
 *
 * <p><b>交互形态</b>（这类顶栏搜索下拉的通用做法，视觉与内容都是本站自己的）：</p>
 * <ol>
 *   <li><b>搜索历史</b>—— 默认<b>只占一行</b>，横向排开、超出部分渐隐；点"更多"才展开成多行。
 *       这是"不喧宾夺主"的关键：历史是你已经知道的东西，不该把热门挤下去。
 *       每条右侧带一个小 <b>×</b>（单条删除），标题行右侧有「清空」（删全部）。</li>
 *   <li><b>热门搜索</b>—— 两列网格 + 排名序号 + 「热」/「新」徽标，排在历史<b>下面</b>。</li>
 *   <li>输入框有内容时出现 <b>×</b> 可一键清空输入（与历史项的 × 不是同一个东西）；
 *       键盘 `↑`/`↓` 在历史与热门之间连续移动，
 *       `Enter` 搜高亮项（没有高亮则搜输入框内容），`Esc` 关闭。</li>
 * </ol>
 *
 * <p><b>刻意没做的几件事（避免照搬他人产品的视觉符号）</b>：</p>
 * <ul>
 *   <li><b>不做"变灰"式隐藏</b>：有些站点会把靠后的热搜用浅灰弱化，
 *       那本质是用视觉手段掩盖"内容不够"。本项目直接按销量排序、有多少展示多少。</li>
 *   <li><b>排名用主题色而不是套色徽章</b>：`main` 是本站品牌色；排名只是"第几位"这个信息，
 *       不需要再造一套金银铜的视觉体系。</li>
 *   <li><b>「热」/「新」只用本站语义色</b>（`danger` / `success`），
 *       与按钮、警告等其它 UI 共用同一套色板，不引入第二套配色。</li>
 *   <li><b>不用 emoji 风格的火苗图标</b>：那是他人产品的品牌符号，不是通用图标。</li>
 * </ul>
 *
 * <p><b>数据来源</b>：热门词来自后端 `GET /search/v2/search/trending`（`tj-search`），
 * 由后端按销量排序并算好 `hot` / `fresh` 标记 —— 前端不自己判断"多少算热"，
 * 否则会出现两份口径。</p>
 *
 * <p><b>搜索历史</b>由 {@link useSearchHistory} 负责（localStorage 持久化、重复词提到最前、
 * 上限 10 条、单条 × 删除、清空全部、脏数据降级），本组件只负责渲染与交互。</p>
 */

import { computed, nextTick, ref, watch } from 'vue'
import { useDebounceFn, useEventListener } from 'vue-hooks-plus'

import { getTrendingKeywords } from '@/api/class'
import type { TrendingItemVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import { useSearchHistory } from '@/composables/useSearchHistory'
import { useI18n } from '@/locales'

/** 历史折叠时占的行数 */
const HISTORY_COLLAPSED_LINES = 1
/** 热门搜索最多展示条数（后端也会截，这里再兜一层，防止后端配置被调大后撑爆面板） */
const TRENDING_MAX = 10

const props = withDefaults(
  defineProps<{
    /** 输入框占位符 */
    placeholder?: string
    /**
     * 是否启用复合下拉。
     *
     * <p>只有首页开启：首页正是最需要"帮用户选词"的地方（用户还没有明确目标），
     * 而搜索结果页自带筛选区，再叠一层下拉会挡住结果。</p>
     */
    panel?: boolean
  }>(),
  { placeholder: '', panel: false },
)

const emit = defineEmits<{
  /** 用户提交了搜索（点放大镜 / 回车 / 点某个候选词） */
  (e: 'search', keyword: string): void
}>()

const { t } = useI18n()

/**
 * 输入框里的当前内容。
 *
 * 用 `defineModel` 而不是内部 ref + `watch` 回写：父组件（Header / 抽屉）需要在路由变化时
 * 把关键词填进来，`defineModel` 让"父子同一份状态"成为默认行为。
 */
const keyword = defineModel<string>({ default: '' })

/**
 * 搜索历史。
 *
 * <p>规则（去重 / 上限 / 截断 / 脏数据降级 / localStorage 不可用时的内存态）
 * 全部收在 {@link useSearchHistory} 里，这里只拿"读一份 + 三个动作"。
 * 面板里每项右侧那个 × 走的就是 `removeHistory`。</p>
 */
const { history, remember: rememberKeyword, remove, clear: clearAll } = useSearchHistory()

/** 热门搜索词（后端已按销量排好序、算好标记） */
const trending = ref<TrendingItemVO[]>([])
/** 热门词是否还在请求中（决定面板在"暂时没内容"时显示什么） */
const trendingLoading = ref(false)
/** 面板是否展开 */
const open = ref(false)
/** 历史是否已展开（默认折叠成一行） */
const historyExpanded = ref(false)
/** 键盘高亮项的下标，-1 表示没有高亮（此时回车搜输入框本身） */
const activeIndex = ref(-1)
/** 鼠标是否在面板上：在面板上时输入框失焦也不关，否则点不中候选词 */
const panelHovered = ref(false)

const rootRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)

/** 正在输入的关键词（历史与热门都要把它滤掉，否则面板里会挂着一条与输入框一模一样的候选） */
const current = computed(() => keyword.value.trim())

/** 历史段要展示的词 */
const historyView = computed<string[]>(() =>
  history.value.map((w) => w.trim()).filter((w) => w && w !== current.value),
)

/** 热门段要展示的词 */
const trendingView = computed<TrendingItemVO[]>(() =>
  trending.value
    .filter((item) => (item.name ?? '').trim() && (item.name ?? '').trim() !== current.value)
    .slice(0, TRENDING_MAX),
)

/**
 * 面板里有没有内容可展示。
 *
 * <p>注意它<b>不</b>参与"要不要弹面板"的判断（见 {@link openPanel}）——
 * 一获得焦点就该弹出，与主流站点的做法一致；这里只决定面板内部渲染哪一段。</p>
 */
const hasContent = computed(() => historyView.value.length > 0 || trendingView.value.length > 0)

/**
 * 候选词序列 = 历史 + 热门（去重保序）。
 *
 * 键盘上下键与回车都基于它，这样"看到的顺序"与"上下键移动的顺序"完全一致。
 */
const candidates = computed<string[]>(() => {
  const seen = new Set<string>()
  const all: string[] = []
  for (const word of [...historyView.value, ...trendingView.value.map((i) => i.name ?? '')]) {
    const trimmed = word.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    all.push(trimmed)
  }
  return all
})

/**
 * 历史是否超过折叠行数。
 *
 * <p>用字符宽度估算而不是读 DOM：读 `scrollHeight` 需要等布局完成，
 * 而面板是 `v-if` + Transition 渲染的，时机很难拿准 ——
 * 估算最多让"更多"按钮早出现或晚出现一点，不会出错。
 * 中文按 1 计、其它按 0.6 计，与 `text-12px` 下的实际宽度接近。</p>
 */
const historyOverflows = computed(() => {
  const budget = 46 // 一行大约能放多少个"中文当量"字符（含间距，实测值）
  let used = 0
  for (const word of historyView.value) {
    for (const ch of word) {
      used += /[\u4e00-\u9fa5\uff00-\uffef]/.test(ch) ? 1 : 0.6
    }
    // 4.4 ≈ 左右内边距 + 边框 + 单条删除那个 ×（约 18px）的当量，见模板里的历史项结构
    used += 4.4
    if (used > budget * HISTORY_COLLAPSED_LINES) return true
  }
  return false
})

/** 是否需要"更多 / 收起"按钮 */
const showMoreToggle = computed(() => historyOverflows.value || historyExpanded.value)

/**
 * 拉热门搜索词。
 *
 * 失败就保持空数组（热门整块不渲染），错误提示由拦截器统一负责 ——
 * 首页不该因为热搜接口挂了就弹一个红 toast。
 */
const loadTrending = async (): Promise<void> => {
  trendingLoading.value = true
  try {
    const list = unwrapData(await getTrendingKeywords())
    trending.value = (list ?? []).filter((item) => (item.name ?? '').trim())
  } catch {
    trending.value = []
  } finally {
    trendingLoading.value = false
  }
}

/**
 * 删掉单条历史（面板里每项右侧那个 ×）。
 *
 * <p>删完把焦点还给输入框：× 点掉之后那个 DOM 节点就没了，浏览器会把焦点丢回 `body`，
 * 键盘用户（Tab 到 × 再回车）会因此"焦点掉出面板"，120ms 后的失焦关闭逻辑随即把面板关掉，
 * 看起来像"点了删除整个面板都没了"。鼠标操作本来就有 `panelHovered` 兜着，
 * 这一步主要是给键盘与触屏留的后路。</p>
 */
const removeHistory = (word: string): void => {
  remove(word)
  void focus()
}

/**
 * 清空历史。
 *
 * <p>顺带复位"展开态"与键盘高亮：清空后历史段整块不渲染，
 * 留着 `activeIndex` 会让下一次 ↑/↓ 从一个已经不存在的下标开始。</p>
 */
const clearHistory = (): void => {
  clearAll()
  historyExpanded.value = false
  activeIndex.value = -1
}

/**
 * 真正提交搜索。
 *
 * <p>先记录再 `emit`：记录的是"提交出去的那一份"，所以从热搜点进来的词、
 * 从历史点回来的词同样会被提到最前 —— 这才是"我最近搜过什么"的真实顺序。</p>
 */
const submit = (word: string): void => {
  const trimmed = word.trim()
  if (!trimmed) return
  keyword.value = trimmed
  rememberKeyword(trimmed)
  close()
  emit('search', trimmed)
}

/**
 * 输入框回车。
 *
 * 有高亮项就搜高亮项（这是"上下键选词"的兑现），否则搜输入框里的内容 ——
 * 光打字直接回车 = 搜自己打的词。
 */
const onEnter = (): void => {
  const picked = activeIndex.value >= 0 ? candidates.value[activeIndex.value] : undefined
  submit(picked ?? keyword.value)
}

/**
 * 打开面板。
 *
 * <p><b>只要在首页（`panel`）就开，不要求"已经有内容"</b>：主流站点的顶栏搜索都是
 * <b>一获得焦点就弹</b>，如果这次聚焦什么都没弹出来，用户会以为控件坏了。
 * 内容还没到位时（热搜正在请求、且本地还没有历史）面板里显示一小行加载态，
 * 而不是"什么都不发生"。</p>
 */
const openPanel = (): void => {
  if (!props.panel) return
  open.value = true
}

/** 关闭面板并清掉高亮 */
const close = (): void => {
  open.value = false
  activeIndex.value = -1
}

/** 键盘导航：上下移动高亮、Esc 关闭 */
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') {
    close()
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

  // 上下键默认会把光标移到输入框首尾，这里要拦掉
  event.preventDefault()
  if (!open.value) {
    openPanel()
    return
  }
  const total = candidates.value.length
  if (total === 0) return
  // 从"无高亮"（-1）往下是第 0 项，往上走是最后一项
  activeIndex.value =
    event.key === 'ArrowDown'
      ? (activeIndex.value + 1) % total
      : (activeIndex.value - 1 + total) % total
}

/** 鼠标悬停某一项时把高亮挪过去，保证"看到的"和"回车会选的"是同一个 */
const onHover = (word: string): void => {
  activeIndex.value = candidates.value.indexOf(word)
}

/**
 * 输入框失焦后关面板。
 *
 * 延迟一点是为了让 `mousedown` 先跑完 —— 点候选词时输入框会先失焦，
 * 立刻关面板的话那次点击就落空了。`panelHovered` 是第二道保险。
 *
 * 第三道保险是"焦点其实还在面板里"：Tab 到历史项右侧的 × 时输入框同样会失焦，
 * 但面板显然不该关（关了就没法按回车删了）。
 */
const onBlur = useDebounceFn(
  (): void => {
    if (panelHovered.value) return
    const active = document.activeElement
    if (active instanceof Node && rootRef.value?.contains(active)) return
    close()
  },
  { wait: 120 },
)

/** 点击组件外部关闭面板 */
useEventListener('click', (event: MouseEvent) => {
  const root = rootRef.value
  if (!root) return
  if (event.target instanceof Node && !root.contains(event.target)) close()
})

// 面板关闭时复位高亮与"更多"的展开态，避免下次打开时残留
watch(open, (value) => {
  if (!value) {
    activeIndex.value = -1
    historyExpanded.value = false
  }
})

// 输入框被清空时高亮也一起清掉
watch(keyword, (value) => {
  if (!value.trim()) activeIndex.value = -1
})

// 加载热门词：只在需要面板时发（搜索页那个实例没有下拉，不该白发一次请求）
if (props.panel) void loadTrending()

/**
 * 供父组件调用：从外部把关键词写进输入框。
 *
 * 搜索页路由变化时要回填 URL 上的 `key`，而 `keyword` 是这个组件的内部状态，
 * 所以暴露一个显式的写入方法，而不是把状态再往上提一层。
 */
const setKeyword = (value: string): void => {
  keyword.value = value
}

/** 供父组件调用：聚焦输入框 */
const focus = async (): Promise<void> => {
  await nextTick()
  inputRef.value?.focus()
}

defineExpose({ setKeyword, focus })
</script>

<template>
  <div
    ref="rootRef"
    class="relative w-full"
    @mouseenter="panelHovered = true"
    @mouseleave="panelHovered = false"
  >
    <!-- 输入框本体：圆角 + 右侧搜索按钮 -->
    <div
      class="flex h-40px w-full items-center rounded-8px border border-solid transition-colors"
      :class="open ? 'border-main bg-white' : 'border-transparent bg-[#edf0f4] hover:bg-[#e6eaf0]'"
    >
      <!--
        ⚠️ 除了 focus 还要挂 click：搜完一跳转到结果页，输入框是**保持聚焦**的
        （头部是常驻布局组件，路由切换不会重建它），
        用户再按浏览器「后退」回到首页时它仍然是聚焦状态 ——
        这时点它不会再触发 focus，面板就"点了没反应"。click 每次都会触发，正好补这个洞。
      -->
      <input
        ref="inputRef"
        v-model="keyword"
        type="text"
        role="combobox"
        autocomplete="off"
        class="min-w-0 flex-1 border-none bg-transparent px-14px text-14px text-ink outline-none"
        :placeholder="placeholder"
        :aria-expanded="open"
        aria-autocomplete="list"
        :aria-controls="panel ? 'header-search-panel' : undefined"
        @focus="openPanel"
        @click="openPanel"
        @blur="onBlur.run"
        @keydown="onKeydown"
        @keyup.enter="onEnter"
      />
      <!-- 清空按钮：只在有内容时出现，平时不占视觉重量 -->
      <button
        v-if="keyword"
        type="button"
        class="flex h-18px w-18px shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-surface-4 p-0 text-10px text-white transition-colors hover:bg-ink-3"
        :aria-label="t('search.clearInput')"
        @click="keyword = ''"
      >
        <i class="pi pi-times" />
      </button>
      <button
        type="button"
        class="mr-6px ml-6px flex h-28px w-34px shrink-0 cursor-pointer items-center justify-center rounded-6px border-none bg-transparent text-ink-3 transition-colors hover:(bg-main text-white)"
        :aria-label="t('common.search')"
        @click="submit(keyword)"
      >
        <i class="pi pi-search text-14px" />
      </button>
    </div>

    <!--
      复合下拉面板。
      ⚠️ 这里**不**用 `hasContent` 做条件：一聚焦就该弹出来（见 openPanel 的说明），
         内容为空时由下面的加载态 / 空态兜住，而不是让面板整个不出现。
    -->
    <Transition name="search-panel">
      <div
        v-if="panel && open"
        id="header-search-panel"
        role="listbox"
        class="absolute left-0 top-46px z-999 w-full rounded-8px bg-white pb-10px shadow-[0_6px_20px_rgba(0,0,0,0.14)]"
      >
        <!-- ==================== 搜索历史（默认一行，可展开） ==================== -->
        <div v-if="historyView.length > 0" class="px-16px pt-12px">
          <div class="mb-8px flex items-center justify-between">
            <span class="text-12px text-ink-3">{{ t('search.history') }}</span>
            <div class="flex items-center gap-12px">
              <button
                v-if="showMoreToggle"
                type="button"
                class="flex cursor-pointer items-center gap-2px border-none bg-transparent p-0 text-12px text-ink-3 transition-colors hover:text-main"
                @click.stop="historyExpanded = !historyExpanded"
              >
                {{ historyExpanded ? t('search.collapse') : t('search.more') }}
                <i class="pi text-9px" :class="historyExpanded ? 'pi-angle-up' : 'pi-angle-down'" />
              </button>
              <button
                type="button"
                data-history-clear
                class="cursor-pointer border-none bg-transparent p-0 text-12px text-ink-3 transition-colors hover:text-danger"
                @click.stop="clearHistory"
              >
                {{ t('search.clearHistory') }}
              </button>
            </div>
          </div>

          <!--
            折叠态：单行横向排布、超出部分渐隐。
            展开态：`flex-wrap` 自然换行。
            ⚠️ 折叠用"裁切 + 渐隐"而不是"只保留前 N 条"：按条数截会让同一份历史
               在不同长度下被截到不同位置，用户会觉得"我的记录丢了"。
          -->
          <div class="relative">
            <div
              class="flex gap-8px"
              :class="historyExpanded ? 'flex-wrap' : 'flex-nowrap overflow-hidden'"
            >
              <!--
                单个历史项 = 外层"胶囊" + 里面两个按钮（词 / ×）。
                ⚠️ 必须是"外层非 button + 内层两个 button"这种结构：
                   如果把 × 直接塞进原来那个词按钮里，就成了 button 套 button ——
                   非法 HTML，浏览器会把嵌套的那个拆到外面，点击行为随之错乱。

                × 是**常显**的（不是 hover 才出现）：它是这个功能唯一的单条删除入口，
                藏起来就等于没有；代价只是每个胶囊多占十几像素，折叠成一行时
                被渐隐裁掉的可能是最后一条 —— 那个取舍比"用户找不到删除"划算。
              -->
              <span
                v-for="word in historyView"
                :key="`h-${word}`"
                data-history-item
                role="option"
                :aria-selected="candidates[activeIndex] === word"
                class="flex max-w-180px shrink-0 items-center rounded-4px border border-solid py-3px pr-4px pl-10px text-12px transition-colors"
                :class="
                  candidates[activeIndex] === word
                    ? 'border-main bg-[#eaf3ff] text-main'
                    : 'border-surface-2 bg-surface text-ink-2 hover:(border-main text-main)'
                "
                @mouseenter="onHover(word)"
              >
                <!-- 词本身：点它 = 直接搜这个词（不是只填进输入框） -->
                <button
                  type="button"
                  class="min-w-0 cursor-pointer truncate border-none bg-transparent p-0 text-inherit"
                  @mousedown.prevent="submit(word)"
                >
                  {{ word }}
                </button>
                <!-- 单条删除：点完不关面板（见 removeHistory 的说明） -->
                <button
                  type="button"
                  :data-history-remove="word"
                  class="ml-4px flex h-16px w-16px shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent p-0 text-10px text-ink-3 transition-colors hover:(bg-danger text-white)"
                  :aria-label="`${t('common.delete')}${word}`"
                  :title="t('common.delete')"
                  @click.stop="removeHistory(word)"
                >
                  <i class="pi pi-times" />
                </button>
              </span>
            </div>
            <!-- 折叠态右侧渐隐，暗示"后面还有" -->
            <div
              v-if="!historyExpanded && historyOverflows"
              class="pointer-events-none absolute right-0 top-0 h-full w-40px bg-gradient-to-r from-transparent to-white"
            />
          </div>
        </div>

        <!-- ==================== 热门搜索（两列 + 排名 + 徽标） ==================== -->
        <div v-if="trendingView.length > 0" class="px-16px pt-14px">
          <div class="mb-6px flex items-center gap-5px">
            <i class="pi pi-chart-line text-12px text-main" />
            <span class="text-12px text-ink-3">{{ t('search.trending') }}</span>
          </div>

          <!--
            两列网格：序号按行成对出现（1、2 在第一行）。
            列间距只给 8px、条目不加左右内边距 —— 面板宽度就等于搜索框（427px），
            多留 1px 横向空间，长课名就少截断一个字。
            `grid-flow-row-dense`：输入关键词时命中的词会从列表里被滤掉，
            不用 dense 就会在网格里留下空洞。
          -->
          <div class="grid grid-flow-row-dense grid-cols-2 gap-x-8px">
            <button
              v-for="item in trendingView"
              :key="`t-${item.id ?? item.name}`"
              type="button"
              role="option"
              :aria-selected="candidates[activeIndex] === item.name"
              class="flex min-w-0 cursor-pointer items-center gap-6px rounded-4px border-none bg-transparent px-4px py-7px text-left text-13px transition-colors"
              :class="
                candidates[activeIndex] === item.name
                  ? 'bg-[#eaf3ff] text-main'
                  : 'text-ink hover:(bg-surface text-main)'
              "
              @mouseenter="onHover(item.name ?? '')"
              @mousedown.prevent="submit(item.name ?? '')"
            >
              <!-- 排名：主题色，不做"前三名金银铜"那套 -->
              <span
                class="w-14px shrink-0 text-center text-12px font-600"
                :class="candidates[activeIndex] === item.name ? 'text-main' : 'text-ink-3'"
              >
                {{ item.rank }}
              </span>
              <span class="min-w-0 flex-1 truncate">{{ item.name }}</span>
              <!--
                徽标：`hot` 优先于 `fresh` —— 一门课可能两个条件都满足，
                同时挂两个标签在 13px 行里太挤，而「有人在买」比「刚上架」更值得说。
                徽标文字只有 1 个字，完整含义放在 `title` 里。
              -->
              <span
                v-if="item.hot"
                class="shrink-0 rounded-2px bg-danger px-4px text-10px leading-15px text-white"
                :title="t('search.badgeHot')"
              >
                {{ t('search.badgeHotShort') }}
              </span>
              <span
                v-else-if="item.fresh"
                class="shrink-0 rounded-2px bg-success px-4px text-10px leading-15px text-white"
                :title="t('search.badgeNew')"
              >
                {{ t('search.badgeNewShort') }}
              </span>
            </button>
          </div>
        </div>

        <!--
          加载态 / 空态。
          只有「历史为空、热搜也还没有」时才会走到这里 —— 面板已经弹出来了，
          总不能是一片空白（那比不弹更让人困惑）。
        -->
        <div
          v-if="!hasContent"
          class="flex items-center justify-center gap-6px px-16px pt-14px pb-2px text-12px text-ink-3"
        >
          <template v-if="trendingLoading">
            <i class="pi pi-spin pi-spinner text-12px" />
            <span>{{ t('common.loading') }}</span>
          </template>
          <template v-else>
            <i class="pi pi-search text-12px" />
            <span>{{ t('search.emptyTip') }}</span>
          </template>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
/* 面板展开 / 收起：轻微下移 + 淡入 */
.search-panel-enter-active,
.search-panel-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.search-panel-enter-from,
.search-panel-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
