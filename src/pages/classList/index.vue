<script setup lang="ts">
/**
 * 课程列表页（迁移自 tj-protal/src/pages/classList/index.vue）
 *
 * <p>结构：分类侧栏 + 差分图轮播 → **全部课程（无限加载）** → 直播公开课 → 新课推荐 →
 * 广告位 → 精品好课。</p>
 *
 * <h3>本轮新增：全部课程无限加载</h3>
 * <p>老页面只有三个推荐位（各 8 条封顶），没有任何"往下翻"的出口 —— 从首页或分类
 * 点进来只能看到推荐位。这里补上真正的主列表：</p>
 * <ul>
 *   <li>数据走 `classSeach`（`GET /search/v2/courses/portal`，后端返回 `PageDTO&lt;CourseVO&gt;`），
 *       与搜索页同一个接口，只是不带关键词；</li>
 *   <li>分页状态机在 `@/composables/useInfiniteScroll`（并发保护 / 到底判定 / 失败重试 /
 *       切换筛选重置，见那个文件的分节注释），底部 UI 在 `@/components/InfiniteList.vue`；</li>
 *   <li>**切换分类 / 排序会清空已加载数据并从第 1 页重来**：只重置页码会让新旧两批数据
 *       混在同一个列表里（这是这类页面最常见的 bug）。</li>
 * </ul>
 *
 * <h3>老项目的问题（保留原有的修复）</h3>
 * <ol>
 *   <li>三个模块全都用 `freeClassData` 渲染同一批数据，另外两个「取数函数」其实是
 *       复制粘贴的 `getClassCategorys`，从没被调用过；这里按模块标题分别取
 *       free / new / best 三个推荐位；</li>
 *   <li>老项目用的 `getFreeClassList`（旧接口）在本项目已合并为
 *       `getRecommendClassList(type)`；</li>
 *   <li>补上 loading 骨架屏与空状态（后端不可用时不白屏）。</li>
 * </ol>
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'

import { classSeach, getClassCategorys, getRecommendClassList } from '@/api/class'
import type { CourseVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import advanceImage from '@/assets/adv.png'
import banner1 from '@/assets/banner1.jpg'
import banner2 from '@/assets/banner2.jpg'
import banner3 from '@/assets/banner3.jpg'
import ClassCards from '@/components/ClassCards.vue'
import ClassCategory from '@/components/ClassCategory.vue'
import Empty from '@/components/Empty.vue'
import InfiniteList from '@/components/InfiniteList.vue'
import SkeletonCategorySide from '@/components/SkeletonCategorySide.vue'
import SkeletonCourseGrid from '@/components/SkeletonCourseGrid.vue'
import type { CategoryNode, CourseCardData } from '@/components/types'
import { absoluteUrl, itemListJsonLd } from '@/config/seo'
import { useCountUp } from '@/composables/useCountUp'
import { useInfiniteScroll, type InfiniteQuery } from '@/composables/useInfiniteScroll'
import { usePageSeo } from '@/composables/usePageSeo'
import { useStaggerReveal } from '@/composables/useStaggerReveal'
import { useI18n } from '@/locales'
// 轮播组件与首页共用一份实现（差分图效果对两个页面都适用，只是自动播放间隔不同）
import DiffSwiper from '@/pages/main/components/DiffSwiper.vue'

import OpenClass from './components/OpenClass.vue'

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()
const route = useRoute()
const router = useRouter()

/** 轮播图：老项目直接用本地切图，不走接口 */
const imags = ref<string[]>([banner1, banner2, banner3])

/**
 * 分类树：首屏自动执行（原来在 onMounted 里无条件调用）。
 * 失败时清掉 data，让 `classCategorys` 落到空数组兜底，也就是「暂无课程分类」空状态。
 */
const categoryRequest = useRequest(() => getClassCategorys(), {
  formatResult: unwrapData,
  onError: () => {
    // 拦截器已统一提示，这里只保证不白屏
    categoryRequest.mutate(undefined)
  },
})
const { loading: categoryLoading } = categoryRequest
/** 分类树；data 首屏是 undefined，沿用空数组兜底 */
const classCategorys = computed<CategoryNode[]>(() => categoryRequest.data.value ?? [])

/**
 * 三个推荐位：各自独立请求，失败时按空数组处理，
 * 避免一个接口挂掉拖垮整页（老项目 `fetchRecommend` 里逐个 catch 的写法）。
 */
const freeRequest = useRequest(() => getRecommendClassList('free'), {
  formatResult: unwrapData,
  onError: () => {
    freeRequest.mutate(undefined)
  },
})
const bestRequest = useRequest(() => getRecommendClassList('best'), {
  formatResult: unwrapData,
  onError: () => {
    bestRequest.mutate(undefined)
  },
})
const newRequest = useRequest(() => getRecommendClassList('new'), {
  formatResult: unwrapData,
  onError: () => {
    newRequest.mutate(undefined)
  },
})

const { loading: freeLoading } = freeRequest
const { loading: bestLoading } = bestRequest
const { loading: newLoading } = newRequest

/** 直播公开课（推荐位 free）；data 首屏是 undefined，沿用空数组兜底 */
const freeClassData = computed<CourseCardData[]>(() => freeRequest.data.value ?? [])
/** 精品好课（推荐位 best） */
const goodClassData = computed<CourseCardData[]>(() => bestRequest.data.value ?? [])
/** 新课推荐（推荐位 new） */
const newClassData = computed<CourseCardData[]>(() => newRequest.data.value ?? [])

/** 三个推荐位任意一个还在请求中就显示骨架屏（与老项目 Promise.all 期间的 loading 等价） */
const recommendLoading = computed(() => freeLoading.value || bestLoading.value || newLoading.value)

// ============================================================
//  全部课程：筛选 / 排序 / 无限加载
// ============================================================

/** 排序选项。`value` 直接透传给后端 `sortBy`，与搜索页的 `SortBar` 用同一套取值 */
const SORTS = [
  { label: '推荐', value: 'all' },
  { label: '最新', value: 'publishTime' },
  { label: '最热', value: 'sold' },
] as const

/** 当前选中的一级分类；`'all'` 表示全部 */
const activeCategory = ref<Id | 'all'>('all')
/** 当前排序 */
const activeSort = ref<string>('all')

/**
 * 重置信号。
 *
 * <p>`useInfiniteScroll` 不关心业务语义，只认"这个值变了 = 换了一批数据"。
 * 把分类与排序拼成一个字符串交给它，切换时就会**清空已加载列表**并从第 1 页重来
 * （只重置页码会造成新旧数据混杂，见 composable 的注释）。</p>
 */
const resetKey = computed(() => `${String(activeCategory.value)}|${activeSort.value}`)

/** 无限加载状态机（并发 / 到底 / 失败 / 重置的处理全在里面） */
const infinite = useInfiniteScroll<CourseVO, InfiniteQuery>({
  pageSize: 12,
  resetKey,
  request: async (params) => {
    const res = await classSeach({
      ...params,
      // 传 undefined 表示"不筛这一项"：axios 会把 undefined 的键直接丢掉
      categoryIdLv1: activeCategory.value === 'all' ? undefined : activeCategory.value,
      sortBy: activeSort.value === 'all' ? undefined : activeSort.value,
    })
    return unwrapData(res)
  },
})

const {
  list: courseList,
  loading: courseLoading,
  loadingMore,
  error: courseError,
  finished,
  isEmpty: courseEmpty,
  total: courseTotal,
  setRoot,
  setSentinel,
  retry: retryCourse,
} = infinite

/**
 * 数字滚动：把"共 N 门课程"里的数字做成滚动效果。
 *
 * <p>数据是异步到达的，所以用 `source` 让它在总数变化后自动重播（并先把数字归零）——
 * 切换分类时总数会先归 0 再涨到新值，正是需要"重滚一次"的场景；
 * 而分页累加时 total 不变（composable 里取 max），不会每翻一页都重滚一遍。</p>
 */
const { el: totalEl, text: totalText } = useCountUp(() => courseTotal.value, {
  source: courseTotal,
})

/**
 * 切换分类：同步进 URL，方便分享与前进后退。
 *
 * <p>⚠️ URL 里写的是**分类名**而不是 id：这是既有的站内链接契约
 * （`classDetails/index.vue` 的结构化数据里就写着 `/classList?category=<分类名>`）。
 * 早先这里写的是 `String(id)`，而 {@link syncCategoryFromRoute} 按**名字**反查 ——
 * 于是点一下分类就会被 URL 同步逻辑判成"匹配不上"、弹回「全部」，
 * 表现为「分类筛选点了没反应」。契约统一成名字后两边才对得上。</p>
 */
const selectCategory = (id: Id | 'all', name = ''): void => {
  if (String(activeCategory.value) === String(id)) return
  activeCategory.value = id
  void router.replace({
    path: '/classList',
    query: id === 'all' ? {} : { category: name || String(id) },
  })
}

/** 切换排序 */
const selectSort = (value: string): void => {
  activeSort.value = value
}

/**
 * 读取 URL 上的 `?category=`。
 *
 * <p>这个契约不是新造的：`classDetails/index.vue` 的站点结构化数据里就写着
 * `/classList?category=xxx`（详情页面包屑的分类链接）。URL 上给的是**分类名**
 * （不是 id），所以这里在分类树里按名字反查 id；同时也接受直接写 id 的写法
 * （手拼的链接、早期版本留下的 URL），避免"名字/id 两套写法各认一半"。</p>
 *
 * <p>分类树是异步到达的：首次同步时它可能还是空的，所以匹配不上时把名字暂存下来，
 * 由下面的 watch 在分类树到达后补一次匹配（否则"从详情页点分类进来"会静默地
 * 停在"全部"上）。</p>
 */
const pendingCategoryName = ref('')

const syncCategoryFromRoute = (): void => {
  const raw = route.query.category
  const name = typeof raw === 'string' ? raw : ''
  if (!name) {
    pendingCategoryName.value = ''
    activeCategory.value = 'all'
    return
  }
  const matched = classCategorys.value.find(
    (item) => item.name === name || String(item.id) === name,
  )
  activeCategory.value = matched ? matched.id : 'all'
  pendingCategoryName.value = matched ? '' : name
}

watch(classCategorys, (list) => {
  const name = pendingCategoryName.value
  if (!name || list.length === 0) return
  const matched = list.find((item) => item.name === name || String(item.id) === name)
  if (!matched) return
  pendingCategoryName.value = ''
  activeCategory.value = matched.id
})

// URL 变化（浏览器前进后退 / 详情页面包屑跳回来）→ 重新同步分类
watch(
  () => route.query.category,
  () => syncCategoryFromRoute(),
)

// ============================================================
//  GSAP 动效
// ============================================================

/** 整页作用域根（限定 ScrollTrigger 的观察范围） */
const pageRoot = ref<Element | null>(null)
/** 课程栅格作用域根（错峰入场单独一个作用域） */
const gridRoot = ref<Element | null>(null)

/**
 * 区块级入场：区块标题、筛选条、广告位、推荐位卡片这些元素用 `data-reveal-item` 标记，
 * 由同一个 composable 统一错峰 —— 元素数量是固定的，所以不需要增量补动画的逻辑。
 *
 * <p>`source` 必须把**所有**会影响这些元素的数据源都算进去：推荐位是四个独立请求，
 * 任何一个后到都会改变页面高度，漏掉谁的 length 就会出现"那批元素渲染出来了却没人给它们建动画"。
 * 拼成字符串（而不是数组）是因为 watch 只做浅比较。</p>
 */
const revealSource = computed(() =>
  [
    courseList.value.length,
    freeClassData.value.length,
    newClassData.value.length,
    goodClassData.value.length,
  ].join('-'),
)

useStaggerReveal('[data-reveal-item]', {
  root: pageRoot,
  source: revealSource,
  y: 24,
  stagger: 0.06,
})

/**
 * 课程卡片错峰：数据异步到达 + 无限加载持续追加，靠 `data-reveal-done` 标记
 * 只给"还没播过"的卡片补动画（否则滚动回来会整片重播一次）。
 */
useStaggerReveal('[data-reveal-card]', {
  root: gridRoot,
  source: courseList,
  y: 32,
  stagger: 0.06,
  duration: 0.55,
})

// 课程列表页：canonical 指向自己的真实路由 /classList（不是 /course，也不是 /），
// 允许收录；用 ItemList 把课程组织成结构化列表。
// 注意：Organization / WebSite 是站点级结构化数据，只应出现在首页，这里不再重复声明。
usePageSeo({
  title: '全部课程',
  description:
    '浏览天机学堂全部IT课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动，助力高薪就业。',
  canonicalPath: '/classList',
  indexing: 'index',
  // 课程数据是异步到达的，用 getter 让结构化数据跟着更新
  jsonLd: () => [
    itemListJsonLd(
      '天机学堂课程列表',
      freeClassData.value.map((item) => ({
        name: item.name,
        // 详情页复用 /classDetails 路由，用 ?id= 定位具体课程。
        // ⚠️ 必须是 id：classDetails/index.vue 读的是 route.query.id，
        // 早先这里写成 detailsId，结构化数据里的课程链接点进去拿不到课程。
        url: absoluteUrl(`/classDetails?id=${item.id}`),
      })),
    ),
  ],
})

onMounted(() => {
  // URL 里的分类名要参与"当前筛选"的判断；分类树未到时由 watch(classCategorys) 补匹配
  syncCategoryFromRoute()
})
</script>

<template>
  <!-- pageRoot：GSAP 区块入场动效的观察范围 -->
  <div :ref="(el) => (pageRoot = el as Element | null)">
    <!-- 分类侧栏 + 差分图轮播 -->
    <div class="container flex py-20px max-md:(flex-col gap-12px py-12px)">
      <div
        class="relative z-9 h-388px w-236px shrink-0 overflow-hidden rounded-8px bg-white shadow-[0_2px_12px_-4px_rgba(25,35,43,0.12)] max-md:(h-auto w-full)"
      >
        <!-- 骨架：形状与真实分类列表一致（行高 78px、五行铺满 388px），加载完不跳动 -->
        <SkeletonCategorySide v-if="categoryLoading" :rows="5" />
        <div v-else-if="classCategorys.length === 0" class="h-388px w-full">
          <Empty :desc="t('common.emptyCategory')" />
        </div>
        <ClassCategory v-else :data="classCategorys" />
      </div>

      <!-- B 站风格差分图轮播：3s 间隔沿用老项目的配置 -->
      <DiffSwiper :data="imags" :interval="3000" />
    </div>

    <!-- ============ 全部课程（无限加载） ============ -->
    <div class="container">
      <section
        class="mt-10px rounded-16px bg-white p-24px shadow-[0_2px_16px_-8px_rgba(25,35,43,0.14)] max-md:(mt-0 rounded-12px p-14px)"
      >
        <!-- 区块标题：左侧色条 + 右侧总数徽标，纯 CSS 装饰（不引入图片资源） -->
        <div class="mb-18px flex flex-wrap items-center justify-between gap-10px">
          <div class="flex items-center gap-10px" data-reveal-item>
            <i
              class="h-22px w-5px shrink-0 rounded-full bg-gradient-to-b from-main to-[#5EB0FF]"
              aria-hidden="true"
            />
            <h2 class="text-22px font-600 text-ink max-md:text-18px">
              {{ t('classList.allCourses') }}
            </h2>
          </div>

          <!-- 总数：数字滚动（从 0 滚到真实值）。骨架阶段不渲染，避免出现"0 门课程"的错觉 -->
          <span
            v-if="!courseLoading && !courseEmpty"
            ref="totalEl"
            class="rounded-full bg-[#F2F8FF] px-12px py-4px text-13px text-main"
          >
            {{ t('classList.totalCount', { count: Number(totalText) }) }}
          </span>
        </div>

        <!-- 筛选条：分类 + 排序。都是"药丸"按钮，窄屏自动换行 -->
        <div class="mb-20px flex flex-col gap-12px" data-reveal-item>
          <div class="flex items-start gap-12px max-md:gap-8px">
            <span class="mt-5px shrink-0 text-13px text-ink-3">
              {{ t('classList.categoryFilter') }}
            </span>
            <div class="flex flex-1 flex-wrap gap-8px">
              <button
                type="button"
                class="cursor-pointer rounded-full border border-solid px-14px py-5px text-13px transition-[color,background-color,border-color,transform] duration-200 active:scale-96 motion-reduce:transition-none"
                :class="
                  activeCategory === 'all'
                    ? 'border-main bg-main text-white'
                    : 'border-surface-3 bg-white text-ink-2 hover:(border-main text-main)'
                "
                @click="selectCategory('all')"
              >
                {{ t('common.all') }}
              </button>
              <button
                v-for="item in classCategorys"
                :key="item.id"
                type="button"
                class="cursor-pointer rounded-full border border-solid px-14px py-5px text-13px transition-[color,background-color,border-color,transform] duration-200 active:scale-96 motion-reduce:transition-none"
                :class="
                  String(activeCategory) === String(item.id)
                    ? 'border-main bg-main text-white'
                    : 'border-surface-3 bg-white text-ink-2 hover:(border-main text-main)'
                "
                @click="selectCategory(item.id, item.name)"
              >
                {{ item.name }}
              </button>
            </div>
          </div>

          <div class="flex items-center gap-12px max-md:gap-8px">
            <span class="shrink-0 text-13px text-ink-3">{{ t('classList.sortBy') }}</span>
            <div class="flex flex-wrap gap-8px">
              <button
                v-for="item in SORTS"
                :key="item.value"
                type="button"
                class="cursor-pointer border-none bg-transparent px-6px py-4px text-13px transition-colors duration-200 motion-reduce:transition-none"
                :class="
                  activeSort === item.value ? 'font-600 text-main' : 'text-ink-2 hover:text-main'
                "
                @click="selectSort(item.value)"
              >
                {{ item.label }}
                <!-- 选中项下方的短横线：纯 CSS 装饰，比背景块更轻 -->
                <i
                  v-if="activeSort === item.value"
                  class="mt-2px block h-2px w-full rounded-full bg-main"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>

        <!-- 首屏骨架屏：形状与真实卡片对齐（封面高度 / 圆角 / 栅格列数一致），
             条数取满一页（12）—— 少画几张的话，数据到达时列表会突然长高一大截，
             那正是骨架屏要避免的"加载完跳动" -->
        <SkeletonCourseGrid v-if="courseLoading" :count="12" />

        <!-- 空状态：CSS/SVG 画的插画位 + 文案（不引入图片资源） -->
        <div
          v-else-if="courseEmpty"
          class="flex flex-col items-center justify-center gap-12px rounded-12px border border-dashed border-solid border-surface-3 py-56px text-ink-3"
        >
          <svg
            class="h-72px w-72px text-surface-4"
            viewBox="0 0 64 64"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M10 14h16a6 6 0 0 1 6 6v30a5 5 0 0 0-5-5H10z" />
            <path d="M54 14H38a6 6 0 0 0-6 6v30a5 5 0 0 1 5-5h17z" />
          </svg>
          <span class="text-14px">{{ t('classList.emptyCourse') }}</span>
        </div>

        <!--
          无限加载列表：
            · setRoot / setSentinel 是 composable 给的回调（子组件不能给只读 prop 赋值）
            · 底部状态（加载中 / 没有更多 / 失败重试）由组件自己渲染
            · @retry 接到 retry 上：失败后必须能手动重来，不能一直转圈
        -->
        <InfiniteList
          v-else
          :list="courseList"
          :loading="courseLoading"
          :loading-more="loadingMore"
          :finished="finished"
          :error="courseError"
          :set-root="setRoot"
          :set-sentinel="setSentinel"
          @retry="retryCourse"
        >
          <template #default>
            <!-- data-course-grid 只给 e2e 定位用：推荐位卡片也带 data-reveal-card，
                 测试要能只数"无限加载"这一片。
                 ⚠️ `[&>*]:w-full!` 写在**卡片外层 div** 上（`[&>*]` 选的是自己的直接子元素）：
                 写在栅格上只会选中外层 div，ClassCards 自带的 w-23% 依然生效，
                 卡片会被压成单元格的 23% 宽（桌面 273px 的格子里只有 63px 的卡片） -->
            <div
              ref="gridRoot"
              data-course-grid
              class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1"
            >
              <div
                v-for="(item, index) in courseList"
                :key="item.id ?? index"
                data-reveal-card
                class="rounded-8px transition-[transform,box-shadow] duration-250 [&>*]:w-full! hover:(translate-y--4px shadow-[0_10px_24px_-10px_rgba(25,35,43,0.28)]) motion-reduce:transition-none"
              >
                <ClassCards :data="item" />
              </div>
            </div>
          </template>
        </InfiniteList>
      </section>
    </div>

    <!-- 直播公开课 -->
    <div class="bg-white pt-30px">
      <OpenClass
        class="container"
        :title="t('classList.liveOpenClass')"
        :data="freeClassData"
        :loading="recommendLoading"
      />
    </div>

    <!-- 新课推荐 -->
    <div class="pt-30px">
      <OpenClass
        class="container"
        :title="t('classList.newCourse')"
        :data="newClassData"
        :loading="recommendLoading"
      />
    </div>

    <!--
      广告位：老项目是 1152~2560px 的定高横幅，这里改成整宽裁切，窄屏不塌。

      ⚠️ hover 的 `transition-opacity` / `hover:opacity-92` 必须放在**内层 `<img>`** 上，
      不能放在这层容器上 —— 容器带 `data-reveal-item`，它的 `opacity` 由 GSAP 补间
      （入场动效补 `autoAlpha`），再挂一个 CSS `transition: opacity` 就是两个东西抢同一个属性。
      首页那处踩过：容器 opacity 卡在 **0.2244** 再也不动，深蓝横幅叠在白底上看起来"泛白"，
      而且 `data-reveal-done` 已打上、`collect()` 不会再收它 ⇒ 永久卡住（详见 `main/index.vue` 的注释）。
    -->
    <div
      class="h-72px w-full cursor-pointer overflow-hidden max-md:h-48px"
      data-reveal-item
      @click="router.push('/classSearch')"
    >
      <img
        :src="advanceImage"
        alt=""
        class="h-full w-full object-cover transition-opacity duration-200 hover:opacity-92"
      />
    </div>

    <!-- 精品好课 -->
    <div class="bg-white pt-30px">
      <OpenClass
        class="container"
        :title="t('classList.bestCourse')"
        :data="goodClassData"
        :loading="recommendLoading"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
