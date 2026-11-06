<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Skeleton from 'primevue/skeleton'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import { getCourseLearning } from '@/api/class'
import {
  getClassDetails,
  getClassList,
  getClassTeachers,
  recordCourseView,
} from '@/api/classDetails'
import { getEvaluationPage, getEvaluationSummary } from '@/api/evaluation'
import { enrolledFreeCourse, putCarts } from '@/api/order'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import type { CourseEvaluationSummaryVO, CourseEvaluationVO } from '@/api/evaluation'
import iconWeixin from '@/assets/icon_weixin.svg'
import Breadcrumb from '@/components/Breadcrumb.vue'
import Empty from '@/components/Empty.vue'
import SkeletonCourseDetail from '@/components/SkeletonCourseDetail.vue'
import TableSwitchBar from '@/components/TableSwitchBar.vue'
import type { TableSwitchItem } from '@/components/types'
import {
  DEFAULT_OG_IMAGE,
  absoluteUrl,
  assetUrl,
  breadcrumbJsonLd,
  stripHtml,
  truncate,
} from '@/config/seo'
import { usePageSeo } from '@/composables/usePageSeo'
import type {
  ChapterItem,
  CourseDetail,
  FaqItem,
  LikeCardItem,
  Teacher,
  TeacherSlide,
} from '@/pages/classDetails/types/courseDetail'
import { useUserStore } from '@/stores/user'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

import Ask from './components/Ask.vue'
import ClassAbout from './components/ClassAbout.vue'
import ClassAsk from './components/ClassAsk.vue'
import ClassCatalogue from './components/ClassCatalogue.vue'
import LikeCards from './components/LikeCards.vue'
import Note from './components/Note.vue'
import type { CourseBaseInfo, CourseTeacher, CourseCatalog } from '@/api/classDetails'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

/**
 * 课程 id。
 * 路由契约（docs/migration-conventions.md §8）是 `/classDetails?id=<课程id>`，
 * 所以这里取 query.id（原骨架取的是 query.detailsId / params.id，拿不到课程 id，
 * 会让下面 JSON-LD 里的 Course.identifier 丢掉）。
 *
 * id 是雪花号：后端保留了 `BrowserCompatible`，下发到前端就是**字符串**，
 * 所以这里**原样保留字符串**、不 `Number()`（`Number('1587999779978223618')` 会变成
 * `1587999779978223600`，请求就打到了不存在的课程上）；取不到 id 时是空串，
 * 与原来回退 `0` 的语义一致（下面的请求照发、页面走空状态）。
 */
const detailsId = computed<Id>(() => {
  const raw = route.query.id
  return typeof raw === 'string' && raw !== '' ? raw : ''
})

// ===== 页面状态 =====
/** 是否已报名：免费课报名成功、付费课已购买都为 true */
const [isSignUp, { set: setIsSignUp, setTrue: markSignedUp }] = useBoolean(false)
/** 收藏：老项目只是本地开关，没有对应接口 */
const [isCollection, { toggle: toggleCollection }] = useBoolean(false)
/** 当前 tab：1 课程介绍，2 课程目录，3 问答，4 笔记，5 用户评价 */
const actId = ref(1)

// ===== 数据加载（后端不可用时 data 停在 undefined，派生值一律回退成安全默认值，页面不白屏） =====

/**
 * 课程详情。
 * 老的 ref 初值是 {}，这里保持同样的形状：模板与 JSON-LD 都按「空对象」兜底。
 */
const {
  data: detailData,
  loading: detailLoading,
  mutate: resetDetail,
} = useRequest(() => getClassDetails(detailsId.value), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<CourseBaseInfo>,
  // 失败时清掉旧数据，回到「加载失败」空状态（错误提示由拦截器统一负责）
  onError: () => resetDetail(() => undefined),
})

const baseDetailsData = computed<CourseDetail | Record<string, never>>(
  () => (detailData.value ?? {}) as unknown as CourseDetail,
)

/** 按 size 分组 */
const chunk = (list: Teacher[], size: number): Teacher[][] => {
  const result: Teacher[][] = []
  for (let i = 0; i < list.length; i += size) {
    result.push(list.slice(i, i + size))
  }
  return result
}

/** 讲师 */
const {
  data: teachersData,
  loading: teachersLoading,
  mutate: resetTeachers,
} = useRequest(() => getClassTeachers(detailsId.value), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<CourseTeacher[]>,
  onError: () => resetTeachers(() => undefined),
})

/** 过滤掉用户端不展示的讲师（接口层的 `CourseTeacher` 与页面 `Teacher` 同形，无需再收窄） */
const visibleTeachers = computed(() =>
  (teachersData.value ?? []).filter((item) => item.isShow !== false),
)
/**
 * 讲师轮播分组，每组最多 2 位。
 * 老项目的分组循环会把同一位老师同时放进两组（bug），这里改成标准的 chunk。
 */
const teacherSlides = computed<TeacherSlide[]>(() => chunk(visibleTeachers.value, 2))
/** SEO 的 Course.instructor 只取第一位主讲 */
const baseClassTeacher = computed<Teacher | Record<string, never>>(
  () => visibleTeachers.value[0] ?? {},
)

/** 课程目录 */
const {
  data: chaptersData,
  loading: chaptersLoading,
  mutate: resetChapters,
} = useRequest(() => getClassList(detailsId.value), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<CourseCatalog[]>,
  onError: () => resetChapters(() => undefined),
})

/** 课程目录（接口层的 `CourseCatalog` 字段是页面 `ChapterItem` 的超集，无需再收窄） */
const classListData = computed<ChapterItem[]>(() => chaptersData.value ?? [])

/**
 * 是否已购买：接口返回 data 为 null 表示没买。
 *
 * 这里刻意**不用** formatResult 解包：老实现还要判断 `code === 200`，
 * 而响应拦截器对业务错误码是「照常 resolve + toast」，非 200 时后端并不保证 data 为空，
 * 只解包 data 会把「请求失败」误判成「已购买」。
 */
const { loading: learningLoading, run: loadLearning } = useRequest(
  () => getCourseLearning(detailsId.value),
  {
    manual: true,
    onSuccess: (res) => setIsSignUp(res?.code === 200 && Boolean(res.data)),
    onError: () => setIsSignUp(false),
  },
)

/** 首屏四个请求（详情 / 讲师 / 目录 / 是否已购）是否还在加载 */
const loading = computed(
  () =>
    detailLoading.value || teachersLoading.value || chaptersLoading.value || learningLoading.value,
)

// ===== 展示用派生值：接口没返回时一律回退成 0 / 空串，避免渲染出 NaN =====
const hasDetail = computed(() => Boolean(baseDetailsData.value.name))
const coverUrl = computed(() => baseDetailsData.value.coverUrl || '')
const cataTotalNum = computed(() => Number(baseDetailsData.value.cataTotalNum) || 0)
const validDuration = computed(() => Number(baseDetailsData.value.validDuration) || 0)
const score = computed(() => Number(baseDetailsData.value.score) || 0)
const price = computed(() => Number(baseDetailsData.value.price) || 0)
/** 老项目用 `price != '0'` 判断付费课，等价写成 price > 0 */
const isPaid = computed(() => price.value > 0)
/** 面包屑只展示最后一级分类名 */
const cateName = computed(
  () =>
    (baseDetailsData.value.cateNames || '').split('/').filter(Boolean).slice(-1)[0] || '课程详情',
)
/** 「问答 / 笔记」两个 tab 需要登录且已报名 */
const canAsk = computed(() => userStore.isLogin() && isSignUp.value)

/** 评价汇总和公开评价列表，课程详情页直接展示真实数据。 */
const { data: evaluationSummaryData } = useRequest(() => getEvaluationSummary(detailsId.value), {
  formatResult: unwrapData<CourseEvaluationSummaryVO>,
})
const { data: evaluationPageData } = useRequest(
  () => getEvaluationPage({ courseId: detailsId.value, pageNo: 1, pageSize: 10 }),
  { formatResult: unwrapData<{ list: CourseEvaluationVO[]; total: number; pages: number }> },
)
const evaluationSummary = computed(() => evaluationSummaryData.value)
const evaluations = computed(() => evaluationPageData.value?.list ?? [])

// ===== tab 数据（老项目是写死的两份静态数据） =====
const loggedTable: TableSwitchItem[] = [
  { id: 1, name: '课程介绍' },
  { id: 2, name: '课程目录' },
  { id: 3, name: '问答' },
  { id: 4, name: '笔记' },
  { id: 5, name: '用户评价' },
]
const guestTable: TableSwitchItem[] = [
  { id: 1, name: '课程介绍' },
  { id: 2, name: '课程目录' },
  { id: 5, name: '用户评价' },
]
const tableBar = computed<TableSwitchItem[]>(() => (canAsk.value ? loggedTable : guestTable))

// ===== 常见问题：老项目是写死的静态文案 =====
const askData: FaqItem[] = [
  { ask: '如何查看已购课程？', answer: '请用购课账号登录，点击【我的学习】进入。' },
  { ask: '课程购买后可以更换吗？', answer: '如需更换课程请咨询客服为您确认是否可以更换。' },
  { ask: '无法登录怎么办？', answer: '请更换不同浏览器。' },
  { ask: '课程过期了怎么办？', answer: '课程过期无法观看了哦，请在有效期内进行观看课程。' },
]

/**
 * 猜你喜欢：老项目同样是写死的两条演示数据（原字面量里有重复 key，这里去掉了重复项）。
 * `@/api/class` 有推荐接口 getRecommendClassList，但课程详情页从来没有接，
 * 迁移时保持数据来源不变，只把 demo 数据整理成合法字面量。
 */
const likeData: LikeCardItem[] = [
  {
    id: 4600001972100377,
    name: '配源码+笔记）玩转MySQL数据库之终极教程',
    coverUrl:
      'http://img-qn-3.51miz.com/preview/muban/00/00/50/44/M-504460-F3103C10.jpg!/quality/90/unsharp/true/compress/true/fw/640/clip/640x500a0a0',
    duration: 444,
    sections: 45,
    sold: 234,
    price: 64540,
    teacher: '李老师',
  },
  {
    id: 4600001972100378,
    name: '配源码+笔记）玩转MySQL数据库之终极教程',
    coverUrl:
      'http://img-qn-3.51miz.com/preview/muban/00/00/50/44/M-504460-F3103C10.jpg!/quality/90/unsharp/true/compress/true/fw/640/clip/640x500a0a0',
    duration: 444,
    sections: 45,
    sold: 234,
    price: 64540,
    teacher: '李老师',
  },
]

onMounted(() => {
  // 详情 / 讲师 / 目录由 useRequest 自动执行；是否已购要登录后才查，所以这里手动触发
  void recordCourseView(detailsId.value).catch(() => undefined)
  if (userStore.isLogin()) {
    loadLearning()
  }
})

// ===== 交互 =====

/** tab 切换 */
const changeTable = (id: number): void => {
  actId.value = id
}

/** 未登录时弹确认框；返回 false 表示流程中断 */
const validation = (): boolean => {
  if (userStore.isLogin()) return true

  getConfirm()?.require({
    message: '您还没有登录 请先去登录',
    header: '确认登录',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '登录购买',
    rejectLabel: '继续浏览',
    accept: () => {
      void router.push('/login')
    },
    reject: () => {},
  })
  return false
}

/** 加入购物车：动作类请求（成功后只弹提示），直接调用接口即可 */
const addCarts = async (): Promise<void> => {
  if (!validation()) return
  try {
    const res = await putCarts({ courseId: detailsId.value })
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '提示', detail: '已加入购物车', life: 3000 })
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 立即购买。
 *
 * 老项目只往 dataCache 里塞了课程对象就跳 /pay/settlement，而结算页读的是
 * `?courseIds=`（结算页里读 store 的代码是注释掉的），所以那条链路其实拿不到课程。
 * 这里按 §8 的路由契约带上 courseIds。
 */
const payHandle = (): void => {
  if (!validation()) return
  router.push({ path: '/pay/settlement', query: { courseIds: String(detailsId.value) } })
}

/** 免费课报名：动作类请求（成功后只置报名态 / 弹提示），直接调用接口即可 */
const signUpHandle = async (): Promise<void> => {
  if (!validation()) return
  try {
    const res = await enrolledFreeCourse(detailsId.value)
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '提示', detail: '报名成功', life: 3000 })
      markSignedUp()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 马上学习 */
const goLearning = (): void => {
  router.push({ path: '/learning', query: { id: String(detailsId.value) } })
}

// usePageSeo 接收一个 getter，getter 内部可以访问响应式数据
// 数据变化时 getter 会重新执行，head 自动更新
usePageSeo(() => {
  // 取出课程详情数据（ref，所以要用 .value）
  const data = baseDetailsData.value

  // ============================================================
  // 【关键点】为什么一开始要 noindex, follow？
  // ------------------------------------------------------------
  // getter 会先执行一次（数据还没到）。
  // 如果此时直接 index, follow，爬虫可能抓到一个空页面并索引，
  // 产生低质收录，反而拖累整站。
  // 所以这里用 indexing: 'dynamic' + dynamicIndex: false 先 noindex 占位，
  // 等数据到了再由 dynamicIndex 自动切回 index, follow。
  //
  // 注意：noindex 是“不索引”，follow 是“页面上的链接仍然可以跟踪”，
  // 两者不冲突。
  // ============================================================
  if (!data?.name) {
    return {
      // 先给一个通用标题，避免出现“undefined”
      title: '课程详情',
      // 沿用原有的「天机学堂课程」后缀，明确这是课程页
      titleTemplate: '%s - 天机学堂课程 | 黑马程序员旗下IT职业教育',
      // 详情页没有独立路由，canonical 固定指向 /classDetails
      canonicalPath: '/classDetails',
      indexing: 'dynamic',
      dynamicIndex: false,
    }
  }

  // ===== 1. 准备基础变量 =====

  // 课程名称，后面标题、结构化数据都要用
  const name = data.name

  // 课程描述：后端 CourseBaseInfoVO 里课程简介是 introduce（没有 description / introduction），
  // 再用 stripHtml 去掉 HTML 标签、合并连续空白，保证 meta description 是纯文本
  const rawDesc = stripHtml(data.introduce)

  // 最终用于 meta description 的文本：
  // 如果 rawDesc 有内容，截断到 140 字（搜索引擎一般显示 120~160）
  // 如果没有，就用课程信息拼一段兜底描述
  const desc = rawDesc
    ? truncate(rawDesc, 140)
    : `天机学堂《${name}》课程，共${data.cataTotalNum || 0}节，${data.validDuration > 99 ? '永久有效' : `${data.validDuration}个月有效期`}，黑马程序员名师授课，实战驱动，助力高薪就业。`

  // 当前页面的规范地址：详情页没有独立路由，统一用列表路径，
  // 不把课程 id 拼进 canonical，避免同一门课出现多个规范地址
  const canonicalPath = '/classDetails'

  // 课程封面图：没有就用站点默认分享图兜底；
  // 结构化数据和 og:image 都需要绝对 URL，所以统一走 assetUrl
  const cover = assetUrl(data.coverUrl || DEFAULT_OG_IMAGE)

  // ============================================================
  // 【关键点】JSON-LD 和 meta 标签有什么区别？
  // ------------------------------------------------------------
  // 两者互补，不冲突：
  //
  //   meta 标签：
  //     - 作用：给搜索引擎看标题、摘要、索引指令
  //     - 表现：影响搜索结果的标题和描述
  //     - 形式：<meta name="..." content="...">
  //
  //   JSON-LD：
  //     - 作用：给搜索引擎看结构化语义
  //     - 表现：可能触发富媒体摘要（评分星星、价格、面包屑）
  //     - 形式：type 为 application/ld+json 的脚本标签
  //
  // 这两部分现在都交给 usePageSeo：meta 走它的具名选项，
  // JSON-LD 放进 jsonLd 数组，由它统一输出脚本标签。
  // ============================================================

  // ===== 2. 课程结构化数据（Course JSON-LD）=====

  // 这段对象最终会以 application/ld+json 输出到 head
  // 作用：让 Google / Bing 理解“这是一个课程”，可能显示评分星星、价格等
  const courseJsonLd = {
    // 【关键点】'@context' 和 '@type' 为什么加引号？
    // 因为 @ 不是合法的 JS 标识符，作为对象 key 必须加引号。
    // '@context'：固定写法，声明这是 schema.org 词汇表
    '@context': 'https://schema.org',
    // '@type'：声明类型为 Course（课程）
    '@type': 'Course',

    // 课程名
    name: name,

    // 课程描述：优先用完整的 rawDesc，没有再用截断的 desc
    description: rawDesc || desc,

    // 课程封面图（绝对 URL）
    image: cover,

    // 课程页面的规范地址（与 canonical 保持一致）
    url: absoluteUrl(canonicalPath),

    // 课程 id：详情页没有独立路由，无法体现在 path 上，
    // 用 identifier 标明当前页面具体是哪门课
    ...(detailsId.value ? { identifier: detailsId.value } : {}),

    // 内容语言
    inLanguage: 'zh-CN',

    // 提供方（开课机构）
    provider: {
      '@type': 'Organization',
      name: '天机学堂',
      // sameAs：告诉搜索引擎这个机构的官网是哪个，用于实体关联
      sameAs: absoluteUrl('/'),
    },

    // ============================================================
    // 【关键点】...(条件 ? { ... } : {}) 是什么？
    // ------------------------------------------------------------
    // 这是 ES6 的对象展开 + 三元表达式。
    //
    //   const obj = { a: 1, ...(cond ? { b: 2 } : {}) }
    //
    //   cond 为真：{ b: 2 } 被展开，obj 变成 { a: 1, b: 2 }
    //   cond 为假：{} 被展开，什么也不加，obj 还是 { a: 1 }
    //
    // 好处：不必写 if 语句，可以在一段对象字面量里按条件加字段。
    // 下面这几处都用到了这个技巧。
    // ============================================================

    // 授课老师：只有 baseClassTeacher 有 name 时才加
    ...(baseClassTeacher.value?.name
      ? {
          instructor: {
            '@type': 'Person',
            name: baseClassTeacher.value.name,
            // 老师头像：有才加
            ...(baseClassTeacher.value.icon ? { image: baseClassTeacher.value.icon } : {}),
          },
        }
      : {}),

    // 评分：只有 data.score 有值时才加
    // 有评分后，搜索结果可能显示星星
    ...(data.score
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            // 你的 score 是 0~100，除以 10 变成 0~10
            // toFixed(1) 保留一位小数
            ratingValue: (data.score / 10).toFixed(1),
            bestRating: '5',
            worstRating: '1',
            // 评价人数，没有就默认 1
            ratingCount: data.evaluationNum || 1,
          },
        }
      : {}),

    // 价格 / 免费信息
    offers: {
      '@type': 'Offer',
      // 你的 price 单位是分，除以 100 变成元，保留两位小数
      price: (data.price / 100).toFixed(2),
      priceCurrency: 'CNY',
      // 表示“有货/可购买”
      availability: 'https://schema.org/InStock',
      url: absoluteUrl(canonicalPath),
      // 只有付费课程才加“有效期起始日”
      // 免费课程加 validFrom 反而奇怪
      ...(data.price === 0
        ? {}
        : {
            validFrom: new Date().toISOString().slice(0, 10),
          }),
    },

    // 课程章节列表：只有 classListData 有数据时才加
    // slice(0, 50) 只取前 50 个，避免 JSON-LD 太大
    ...(classListData.value?.length
      ? {
          hasCourseInstance: classListData.value.slice(0, 50).map((item) => ({
            '@type': 'CourseInstance',
            name: item.name,
            // 在线课程
            courseMode: 'online',
          })),
        }
      : {}),
  }

  // ===== 3. 面包屑结构化数据（BreadcrumbList JSON-LD）=====

  // cateNames 形如 "后端开发/Java/Spring"
  // split('/') 拆成数组，filter(Boolean) 去掉空字符串
  const cateNames = (data.cateNames || '').split('/').filter(Boolean)

  // position 由 breadcrumbJsonLd 统一从 1 开始编号（schema.org 要求）：
  // 首页 → 各级分类 → 当前课程
  const breadcrumbs = breadcrumbJsonLd([
    // 第一项：首页
    { name: '首页', url: absoluteUrl('/') },
    // 中间项：每个分类
    ...cateNames.map((cate) => ({
      name: cate,
      url: absoluteUrl(`/classList?category=${encodeURIComponent(cate)}`),
    })),
    // 最后一项：当前课程
    { name: name, url: absoluteUrl(canonicalPath) },
  ])

  // ===== 4. 返回最终要写入 head 的配置 =====

  return {
    // 页面标题只写课程名，品牌后缀由 usePageSeo 的标题模板统一补齐；
    // 课程页用「天机学堂课程」后缀，与问答页区分开
    title: name,
    titleTemplate: '%s - 天机学堂课程 | 黑马程序员旗下IT职业教育',

    // 搜索结果摘要
    description: desc,

    // canonical：声明规范网址，避免重复内容
    canonicalPath,

    // 详情页要收录：数据到了才允许 index，否则保持 noindex, follow
    indexing: 'dynamic',
    dynamicIndex: true,

    // 分享图用课程封面
    ogImage: cover,
    ogImageAlt: `${name}课程封面`,

    // 结构化数据，由 usePageSeo 输出为 application/ld+json
    jsonLd: [courseJsonLd, breadcrumbs],
  }
})
</script>

<template>
  <div id="classDetails_Index" class="page-wrap">
    <!-- 顶部：课程封面 + 基础信息 + 购买区 -->
    <div class="relative mb-20px md:min-h-350px">
      <!-- 模糊封面背景：纯装饰，窄屏隐藏（老项目这层会把移动端糊成一片） -->
      <div class="absolute left-0 top-0 z-0 hidden h-350px w-full overflow-hidden md:block">
        <img
          v-if="coverUrl"
          :src="coverUrl"
          alt=""
          class="h-350px w-full object-cover opacity-[0.23] blur-30px"
        />
      </div>

      <div class="container relative z-1">
        <Breadcrumb :data="cateName" />

        <!-- 加载中：骨架屏占位，避免首屏空白 -->
        <template v-if="loading && !hasDetail">
          <div class="mb-20px flex flex-col gap-20px md:flex-row">
            <Skeleton height="234px" border-radius="8px" class="w-full md:w-380px" />
            <div class="flex-1">
              <Skeleton width="60%" height="28px" class="mb-20px" />
              <Skeleton width="80%" height="58px" class="mb-40px" />
              <Skeleton width="200px" height="30px" />
            </div>
          </div>
          <Skeleton height="90px" border-radius="8px" />
        </template>

        <template v-else-if="hasDetail">
          <div class="relative z-1 mb-20px flex flex-col gap-20px md:flex-row">
            <img
              :src="coverUrl"
              alt=""
              class="h-auto w-full rounded-8px object-cover md:h-234px md:w-380px"
            />

            <div class="min-w-0 flex-1">
              <h1 class="mb-20px text-24px font-500 leading-40px text-ink md:leading-60px">
                {{ baseDetailsData.name }}
              </h1>

              <div class="mb-40px flex flex-wrap">
                <div
                  class="mr-20px border-r border-solid border-ink-3 pr-20px md:(mr-50px pr-50px)"
                >
                  <div class="mb-10px text-14px text-ink-3">课程数</div>
                  <div class="text-18px font-600">{{ cataTotalNum }}节</div>
                </div>
                <div
                  class="mr-20px border-r border-solid border-ink-3 pr-20px md:(mr-50px pr-50px)"
                >
                  <div class="mb-10px text-14px text-ink-3">有效期</div>
                  <div class="text-18px font-600">
                    {{ validDuration > 99 ? '永久有效' : `${validDuration}月` }}
                  </div>
                </div>
                <div>
                  <div class="mb-10px text-14px text-ink-3">评分</div>
                  <div class="text-18px font-600">
                    {{ score > 0 ? (score / 10).toFixed(1) : '暂无评价' }}
                  </div>
                </div>
              </div>

              <div class="flex">
                <div
                  class="bt-wt bt-round marg-rt-15 text-14px leading-22px"
                  :class="isCollection ? 'text-main' : ''"
                  @click="toggleCollection"
                >
                  <i
                    :class="isCollection ? 'pi pi-bookmark-fill' : 'pi pi-bookmark'"
                    class="mr-4px"
                  />
                  收藏
                </div>
                <div class="bt-wt bt-round text-14px leading-22px">
                  <img
                    :src="iconWeixin"
                    alt=""
                    class="relative top-3px mr-4px inline-block h-14px w-14px"
                  />
                  分享
                </div>
              </div>
            </div>
          </div>

          <!-- 价格 / 购买区 -->
          <div
            class="relative z-1 flex flex-col justify-between gap-10px rounded-8px bg-white p-20px md:h-90px md:flex-row md:items-center"
          >
            <div class="flex items-center">
              <template v-if="isPaid">
                <span class="text-38px font-600 text-danger max-md:text-28px">
                  ￥{{ price.toFixed(2) }}
                </span>
                <span class="ml-15px text-ink-3 md:ml-60px">课前随时退 · 售后有保障</span>
              </template>
              <span v-else class="text-38px font-600 text-danger max-md:text-28px">免费</span>
            </div>

            <div class="flex items-center">
              <template v-if="!isSignUp">
                <span
                  v-if="isPaid"
                  class="bt-red1 bt-round mr-20px px-40px py-16px text-center leading-18px max-md:(mr-10px px-20px)"
                  @click="addCarts"
                >
                  加入购物车
                </span>
                <span
                  class="bt-red bt-round px-40px py-16px text-center leading-18px max-md:px-20px"
                  @click="isPaid ? payHandle() : signUpHandle()"
                >
                  {{ isPaid ? '立即购买' : '立即报名' }}
                </span>
              </template>
              <span
                v-else
                class="bt-red bt-round px-40px py-16px text-center leading-18px max-md:px-20px"
                @click="goLearning"
              >
                马上学习
              </span>
            </div>
          </div>
        </template>

        <!-- 详情拿不到（课程不存在 / 后端不可用）：给空状态而不是白屏 -->
        <Empty v-else desc="课程信息加载失败，请稍后重试～" />
      </div>
    </div>

    <!-- 主体部分 - start -->
    <div class="container flex flex-col gap-20px md:flex-row">
      <!-- 骨架屏：目录数据没回来时，原本这里是一片空白（页脚会直接顶上来，
           数据到达后整页被推下去一截）。形状与真实结构对齐，所以加载完不跳动。 -->
      <SkeletonCourseDetail v-if="chaptersLoading && classListData.length === 0" :rows="6" />

      <template v-else>
        <div class="min-w-0 flex-1 rounded-8px bg-white p-30px max-md:p-15px">
          <TableSwitchBar :data="tableBar" @change-table="changeTable" />

          <!-- 课程介绍 -->
          <ClassAbout
            v-show="actId === 1"
            :base-details-data="baseDetailsData"
            :base-class-teacher="teacherSlides"
          />
          <!-- 课程目录 -->
          <ClassCatalogue
            v-show="actId === 2"
            :data="classListData"
            :is-sign-up="isSignUp"
            :id="detailsId"
            :loading="loading"
          />
          <!-- 问答模块 -->
          <ClassAsk
            v-if="canAsk"
            v-show="actId === 3"
            :id="detailsId"
            :title="baseDetailsData.name"
          />
          <!-- 笔记模块 -->
          <Note v-if="canAsk" v-show="actId === 4" :id="detailsId" />
          <!-- 用户评价 -->
          <div v-show="actId === 5" class="space-y-20px">
            <div class="flex flex-wrap items-center gap-20px rounded-8px bg-surface p-20px">
              <div>
                <div class="text-14px text-ink-3">综合评分</div>
                <div class="text-28px font-600">
                  {{ evaluationSummary?.avgScore?.toFixed(1) ?? '0.0' }}
                </div>
              </div>
              <div class="text-14px text-ink-3">
                {{ evaluationSummary?.total ?? 0 }} 条评价 · 好评率
                {{ evaluationSummary?.goodRate ?? 0 }}%
              </div>
            </div>
            <div v-if="evaluations.length" class="space-y-15px">
              <div
                v-for="item in evaluations"
                :key="item.id"
                class="border-b border-solid border-ink-5 pb-15px"
              >
                <div class="flex items-center gap-10px">
                  <img
                    v-if="item.userIcon"
                    :src="item.userIcon"
                    alt=""
                    class="h-32px w-32px rounded-full"
                  />
                  <span class="text-14px font-500">{{
                    item.userName || (item.anonymous ? '匿名用户' : '用户')
                  }}</span>
                  <span class="text-14px text-main">{{ item.score }} 星</span>
                  <span class="ml-auto text-12px text-ink-3">{{ item.createTime || '' }}</span>
                </div>
                <div v-if="item.content" class="mt-10px text-14px leading-24px text-ink-2">
                  {{ item.content }}
                </div>
              </div>
            </div>
            <div v-else class="flex h-240px items-center justify-center text-ink-3">
              暂无评价，欢迎留下第一条评价。
            </div>
          </div>
        </div>

        <div class="w-full shrink-0 md:w-345px">
          <!-- 常见问题 -->
          <Ask :data="askData" />
          <!-- 猜你喜欢 -->
          <LikeCards :data="likeData" />
        </div>
      </template>
    </div>
    <!-- 主体部分 - end -->
  </div>
</template>
