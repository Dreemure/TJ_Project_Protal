<script setup lang="ts">
/**
 * 课程搜索页（迁移自 tj-protal/src/pages/classSearch/index.vue）
 *
 * 关键词行 + 两组筛选（课程分类 / 收付费）+ 排序 + 翻页 + 结果卡片。
 *
 * 老项目的问题（已修）：
 *   1. 路由同步那段把 `?type=categoryIdLv1&id=x` 写成了 `categoryIdLv2 = id`，
 *      紧接着又被下一行覆盖成 undefined，等于分类面板跳过来时筛选条件全丢；
 *      这里按 `type` 落到对应的层级参数上；
 *   2. `searchType.searchKeys` 直接取 store 里的松散数据当选项，类型对不上；
 *      这里做了一次收窄，拿不到就只留「全部」；
 *   3. 老项目没有 loading 态，请求过程中页面是上一次的结果，这里补了骨架屏与空状态。
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import { classSeach, getClassCategorys } from '@/api/class'
import type { CourseVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id, PageDTO } from '@/api/types'
import pageAct from '@/assets/page_act.png'
import pageActNor from '@/assets/page_act_nor.png'
import ClassCards from '@/components/ClassCards.vue'
import Empty from '@/components/Empty.vue'
import { usePageSeo } from '@/composables/usePageSeo'
import type {
  CategoryQueryType,
  CourseCard,
  SearchKeyGroup,
  SearchKeyOption,
  SearchKeyPayload,
  SearchParams,
  SearchResult,
  SearchRouteQuery,
  SortOption,
} from '@/pages/classSearch/types/courseSearch'
import { useDataCacheStore } from '@/stores/dataCache'
import { useUserStore } from '@/stores/user'

import SearchKey from './components/SearchKey.vue'
import SortBar from './components/SortBar.vue'

const route = useRoute()
const dataCache = useDataCacheStore()
const userStore = useUserStore()

/** 分类层级取值，用于收窄 URL 上的 type 参数 */
const CATEGORY_TYPES: readonly CategoryQueryType[] = [
  'categoryIdLv1',
  'categoryIdLv2',
  'categoryIdLv3',
]

/** 是否是合法的分类层级 */
const isCategoryType = (value: unknown): value is CategoryQueryType =>
  typeof value === 'string' && (CATEGORY_TYPES as readonly string[]).includes(value)

/** 头部 / 首页缓存过的分类，先拿来占位，避免首屏筛选项只剩「全部」 */
const cachedCategoryOptions = (): SearchKeyOption[] =>
  dataCache.courseClassDataes.map(({ id, name }) => ({ id, name }))

const searchType = ref<SearchKeyGroup>({
  subKey: 'categoryIdLv1',
  title: '课程分类',
  searchKeys: [{ id: 'all', name: '全部' }, ...cachedCategoryOptions()],
})
const searchCost = ref<SearchKeyGroup>({
  subKey: 'free',
  title: '收付费',
  searchKeys: [
    { id: 'all', name: '全部' },
    { id: '1', name: '免费' },
    { id: '0', name: '付费' },
  ],
})
const soleBar = ref<SortOption[]>([
  { key: '推荐', value: 'all' },
  { key: '最新', value: 'publishTime' },
  { key: '最热', value: 'sold' },
])

// 搜索参数定义
const searchParams = ref<SearchParams>({
  keyword: '',
  categoryIdLv1: undefined,
  categoryIdLv2: undefined,
  categoryIdLv3: undefined,
  pageNo: 1,
  pageSize: 12,
})

/** 当前页码 */
const page = ref(1)
/** 课程分类组当前选中的 id */
const activeId = ref<Id | 'all'>('all')
/** 是否展示关键词与结果统计那行（清空关键词、未登录搜索时隐藏） */
const [isShow, { set: setIsShow }] = useBoolean(true)

/**
 * 搜索请求。
 *
 * `manual: true`：首屏要先同步完 URL / 缓存里的关键词再发请求，
 * 之后由筛选、排序、翻页、路由变化这些调用点各自触发 `search()`，与老代码一一对应。
 */
const searchRequest = useRequest(() => classSeach({ ...searchParams.value }), {
  // 参数里的 undefined 会被 axios 直接丢掉，不用像老项目那样先 JSON 序列化一遍；
  // 分页返回统一是 PageDTO<T>（{ total, pages, list }），见 toSearchResult
  formatResult: (res) => toSearchResult(unwrapData(res)),
  manual: true,
  onError: () => {
    // 拦截器已统一提示：清掉 data，让下面的兜底回到「搜索结果为空」，
    // 等价老代码 catch 里的 searchResultData = [] / count = 0
    searchRequest.mutate(undefined)
  },
})
const { loading, run: search } = searchRequest

/** 结果 - 课程列表；data 首屏是 undefined，同样走空数组兜底 */
const searchResultData = computed<CourseCard[]>(() => searchRequest.data.value?.list ?? [])
/** 结果总数 */
const count = computed(() => searchRequest.data.value?.total ?? 0)

const totalPages = computed(() => Math.max(1, Math.ceil(count.value / searchParams.value.pageSize)))

// 搜索结果页统一 noindex, follow：
//   noindex —— 不索引这个参数页，避免每个关键词都产生一个重复 URL
//   follow  —— 页面里的课程链接仍可被抓取
// canonical 固定指向不带参数的 /classSearch；标题和描述随关键词动态变化，
// 但索引策略始终是 noindex，不随关键词放开。
usePageSeo(() => {
  const keyword = searchParams.value.keyword || ''

  // 有搜索结果：标题带关键词，但页面仍然 noindex
  const title = keyword ? `“${keyword}”相关课程` : '全部课程'

  const description = keyword
    ? `天机学堂为你找到${count.value}门与“${keyword}”相关的IT课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动。`
    : '天机学堂全部课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动，助力高薪就业。'

  return {
    title,
    // 沿用原有的「天机学堂搜索」后缀，明确这是搜索页
    titleTemplate: '%s - 天机学堂搜索 | 黑马程序员旗下IT职业教育',
    description,
    canonicalPath: '/classSearch',
    indexing: 'noindex',
  }
})

/**
 * 读取路由 query（契约：`?type=categoryIdLv1|2|3&id=x` 或 `?key=关键词`）。
 *
 * URL 上的 id 是字符串，而它本身就是分类 id（雪花号也是字符串），所以**原样保留**，
 * 不要 `Number()`（会截断）；只用 `Number()` 判断「是不是数字」，脏参数当作没传，
 * 避免把垃圾值发给后端。
 */
const readRouteQuery = (): SearchRouteQuery => {
  const { key, type, id } = route.query
  const rawId = typeof id === 'string' && id !== '' && Number.isFinite(Number(id)) ? id : undefined
  return {
    key: typeof key === 'string' ? key : undefined,
    type: isCategoryType(type) ? type : undefined,
    id: rawId,
  }
}

/** 关键词：URL 的 key 优先，其次用头部缓存的关键词（老项目只用了缓存） */
const syncKeyword = (): void => {
  const keyword = readRouteQuery().key || dataCache.searchKey
  searchParams.value.keyword = keyword
  if (keyword) setIsShow(true)
}

/** 分类条件：按 URL 上的 type 落到对应层级，并同步筛选项高亮 */
const syncFiltersFromRoute = (): void => {
  const { type, id } = readRouteQuery()

  // 每次切换都先清空三级条件，避免上一级残留
  searchParams.value.categoryIdLv1 = undefined
  searchParams.value.categoryIdLv2 = undefined
  searchParams.value.categoryIdLv3 = undefined

  if (!type || !id) {
    activeId.value = 'all'
    return
  }

  searchParams.value[type] = id
  activeId.value = id
}

/** 初始化分页页码 */
const initPage = (): void => {
  page.value = 1
  searchParams.value.pageNo = 1
}

/**
 * 接口返回 `PageDTO<CourseVO>`（`{ total, pages, list }`）。
 * CourseVO 的字段与页面 CourseCard 一致，直接取用；取不到数据时给安全默认值。
 */
const toSearchResult = (raw: PageDTO<CourseVO> | undefined): SearchResult => ({
  list: raw?.list ?? [],
  total: raw?.total ?? 0,
})

/**
 * 获取一、二、三级分类信息，补进「课程分类」筛选项。
 *
 * 结果只是就地拷进 `searchType.searchKeys`（老项目同样如此），`data` 在模板与 computed
 * 里没人读，也没有 loading 骨架 / 重取要管，所以直接调接口，老项目也是在 onMounted 里调用。
 */
const loadCategorys = async (): Promise<void> => {
  try {
    const list = unwrapData(await getClassCategorys())
    searchType.value.searchKeys = [{ id: 'all', name: '全部' }, ...(list ?? [])]
  } catch {
    // 拦截器已统一提示；分类拿不到时只剩「全部」（searchKeys 保持初始值）
  }
}

/** 清空搜索关键词 */
const clearSearchKey = (): void => {
  searchParams.value.keyword = ''
  setIsShow(false)
  dataCache.setSearchKey('')
  initPage()
  search()
}

/** 筛选组件对应的事件 */
const searchKey = (payload: SearchKeyPayload): void => {
  // 老项目：未登录时点筛选会顺手清掉关键词缓存
  if (!userStore.isLogin()) {
    setIsShow(false)
    dataCache.setSearchKey('')
  }

  searchParams.value.categoryIdLv1 = undefined
  searchParams.value.categoryIdLv2 = undefined
  searchParams.value.categoryIdLv3 = undefined

  if (payload.key === 'free') {
    searchParams.value.free = payload.value === 'all' ? undefined : Boolean(Number(payload.value))
  }
  // activeId 只跟踪「课程分类」这一组（老项目同样只把它传给分类组），
  // 否则点收付费会把分类组的高亮顶掉
  if (payload.key === 'categoryIdLv1') {
    // 筛选组里「全部」用字符串 'all' 标记；分类 id 原样传（雪花号是字符串，不能 Number）
    searchParams.value.categoryIdLv1 = payload.value === 'all' ? undefined : payload.value
    activeId.value = payload.value
  }

  initPage()
  search()
}

/** 排序操作 */
const sortHandle = (value: string): void => {
  searchParams.value.sortBy = value === 'all' ? undefined : value
  initPage()
  search()
}

/** 翻页操作 */
const pagesHandle = (type: 'add' | 'reduce'): void => {
  if (type === 'add' && page.value >= totalPages.value) return
  if (type === 'reduce' && page.value <= 1) return

  page.value = type === 'add' ? page.value + 1 : page.value - 1
  searchParams.value.pageNo = page.value
  search()
}

// 路由变化（头部搜索、分类面板跳转）→ 重新搜索
watch(
  () => route.fullPath,
  () => {
    syncKeyword()
    syncFiltersFromRoute()
    initPage()
    search()
  },
)

// 头部搜索框在搜索页内再次搜索时只更新了缓存，这里跟着刷新
watch(
  () => dataCache.searchKey,
  (keyword) => {
    if (!keyword || keyword === searchParams.value.keyword) return
    searchParams.value.keyword = keyword
    setIsShow(true)
    initPage()
    search()
  },
)

onMounted(() => {
  syncKeyword()
  syncFiltersFromRoute()
  // 筛选项与首次搜索都在这里发（老项目同样是 onMounted 里两个请求并发）；
  // 搜索要等上面的 query 同步完再发
  void loadCategorys()
  search()
})

onUnmounted(() => {
  // 老项目：离开搜索页时清掉缓存的关键词
  dataCache.setSearchKey('')
})
</script>

<template>
  <div class="pb-40px">
    <div class="container py-30px max-md:py-16px">
      <!-- 关键词与结果统计：未登录或没有关键词时不展示 -->
      <div v-if="userStore.isLogin() && isShow && searchParams.keyword" class="mb-20px ft-14">
        <span
          class="marg-rt-20 inline-block rounded-14px border border-solid border-danger px-14px py-4px"
        >
          关键词：<em class="not-italic text-danger">{{ searchParams.keyword }}</em>
          <i
            class="iconfont zhy-btn_qingchu1 relative -right-4px top-1px cursor-pointer text-18px not-italic text-danger"
            title="清空关键词"
            @click="clearSearchKey"
          />
        </span>
        共找到 <em class="not-italic text-danger">{{ count }}</em> 门“
        <em class="not-italic text-danger">{{ searchParams.keyword }}</em>
        ”相关课程
      </div>

      <!-- 筛选条件 -->
      <div class="text-20px ft-wt-600">全部课程</div>
      <SearchKey :data="searchType" :active="activeId" @search-key="searchKey" />
      <SearchKey :data="searchCost" @search-key="searchKey" />
    </div>

    <div class="bg-white py-30px max-md:py-16px">
      <div class="container">
        <!-- 排序及翻页 -->
        <div class="mb-20px flex flex-wrap items-center justify-between gap-10px">
          <SortBar :data="soleBar" @sort-handle="sortHandle" />

          <div v-if="count > 0" class="flex items-center leading-36px">
            <img
              v-if="page > 1"
              :src="pageAct"
              alt="上一页"
              class="h-36px w-36px rotate-180 cursor-pointer"
              @click="pagesHandle('reduce')"
            />
            <img v-else :src="pageActNor" alt="" class="h-36px w-36px rotate-180" />
            <span class="inline-block w-30px text-center text-12px text-ink-3">
              <em class="not-italic text-main">{{ page }}</em> / {{ totalPages }}
            </span>
            <img
              v-if="page < totalPages"
              :src="pageAct"
              alt="下一页"
              class="h-36px w-36px cursor-pointer"
              @click="pagesHandle('add')"
            />
            <img v-else :src="pageActNor" alt="" class="h-36px w-36px" />
          </div>
        </div>

        <!-- 搜索课程列表 -->
        <div
          v-if="loading"
          class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1"
        >
          <div
            v-for="n in 4"
            :key="n"
            class="h-250px animate-pulse rounded-8px bg-surface-2"
            :class="n > 2 ? 'max-md:hidden' : ''"
          />
        </div>

        <!-- ClassCards 自带 w-23%，栅格里用 !important 让它铺满单元格 -->
        <div
          v-else-if="searchResultData.length > 0"
          class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1 [&>*]:w-full!"
        >
          <ClassCards
            v-for="(item, index) in searchResultData"
            :key="item.id ?? index"
            type="search"
            :data="item"
          />
        </div>

        <Empty v-else desc="搜索结果为空！" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
