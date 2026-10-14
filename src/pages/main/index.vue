<script setup lang="ts">
/**
 * 首页（迁移自 tj-protal/src/pages/main/index.vue）
 *
 * 结构顺序与老项目一致：分类侧栏 + 轮播 → 兴趣模块 → 新课推荐 → 广告位 →
 * 精品好课 → 精品新课 → 右下角悬浮入口（优惠券 / 回到顶部）。
 *
 * 相对老项目修掉的问题：
 *   1. `interestDialog.value(true)` 把 ref 当函数调用，接口返回非 200 时会抛 TypeError；
 *   2. 三个推荐位互相独立请求，任一失败不影响其它模块（老项目多个 catch 里只弹提示）；
 *   3. 没有 loading 态，接口没回来时首屏是一片空白，这里补了骨架屏与空状态。
 *
 * 请求按需交给 vue-hooks-plus（见迁移规范第 11 节）：需要 loading / 重取这类渲染状态的四份
 * 首屏数据用 `useRequest`，保存兴趣这种「动作」直接调 `@/api/*`；布尔状态用 `useBoolean`。
 * 页面里不再出现手写的 `loading.value = true` 与 try/catch/finally。
 *
 * 本轮变化：
 *   · 顶部 Banner 换成 B 站风格差分图轮播（`DiffSwiper`，切换时前后两张反向错位）；
 *   · 各区块进入视口时淡入上移 + 卡片错峰出现（GSAP + ScrollTrigger，
 *     统一走 `useStaggerReveal`，卸载与路由切换都会清理，见 `@/utils/animation`）；
 *   · 加载态换成与真实内容形状对齐的骨架屏（侧栏 / 卡片栅格）。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Dialog from 'primevue/dialog'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import { getClassCategorys, getInterests, getRecommendClassList, setInterests } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import advanceImage from '@/assets/adv.png'
import banner1 from '@/assets/banner1.jpg'
import banner2 from '@/assets/banner2.jpg'
import banner3 from '@/assets/banner3.jpg'
import couponImage from '@/assets/coup.png'
import ClassCategory from '@/components/ClassCategory.vue'
import Empty from '@/components/Empty.vue'
import SkeletonCategorySide from '@/components/SkeletonCategorySide.vue'
import type { CourseCardData, CategoryNode } from '@/components/types'
import { DEFAULT_DESCRIPTION, organizationJsonLd, websiteJsonLd } from '@/config/seo'
import { usePageSeo } from '@/composables/usePageSeo'
import { useStaggerReveal } from '@/composables/useStaggerReveal'
import { useI18n } from '@/locales'
import type { InterestTag } from '@/pages/main/types/main'
import { useDataCacheStore } from '@/stores/dataCache'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

import CheckInterest from './components/CheckInterest.vue'
import DiffSwiper from './components/DiffSwiper.vue'
import Interest from './components/Interest.vue'
import OpenClass from './components/OpenClass.vue'

const userStore = useUserStore()
const dataCache = useDataCacheStore()

// 文案统一走 i18n（类型安全的 useI18n，key 写错在编译期就会报错）
const { t } = useI18n()

/** 轮播图：老项目直接用本地切图，不走接口 */
const imags = ref<string[]>([banner1, banner2, banner3])
/** 弹窗里待保存的兴趣 id（雪花号是字符串，原样存 / 原样提交，不要数值化） */
const interestCatch = ref<Id[]>([])
/**
 * 兴趣设置弹窗。
 *
 * `useBoolean` 返回的是 `Readonly<Ref<boolean>>`，不能用于 `v-model`，
 * 所以 Dialog 改成 `:visible` + `@update:visible`（行为与 v-model 完全一致）。
 */
const [
  interestDialog,
  { setTrue: showInterestDialog, setFalse: hideInterestDialog, set: setInterestDialogVisible },
] = useBoolean(false)
/** 是否展示「回到顶部」（老项目这块的图片写死了 display: none，从来没出现过） */
const [showBacktop, { set: setShowBacktop }] = useBoolean(false)
/** 兴趣是否已经请求过（用于判断「没选过兴趣就自动弹窗」） */
const interestLoaded = ref(false)

// 首页：canonical 指向自己的真实路由 /main（旧写法错写成 `/`，会和入口页重复）。
// 站点级结构化数据（Organization 品牌实体 + WebSite 站点实体）只应出现在首页，
// 品牌名、logo、客服邮箱、站内搜索地址都由 @/config/seo 统一生成，
// 页面里不再出现任何硬编码域名。
//
// 标题沿用首页原有的「品牌在前」排版，所以用 titleTemplate: '%s' 关掉通用模板，
// 把完整标题直接写在 title 里。
usePageSeo({
  title: '天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌',
  titleTemplate: '%s',
  description: DEFAULT_DESCRIPTION,
  canonicalPath: '/main',
  indexing: 'index',
  jsonLd: [organizationJsonLd(), websiteJsonLd()],
})

/**
 * 一/二/三级分类：老项目同时把它写进 dataCache，给搜索页当初始筛选项。
 *
 * 首屏自动执行（原来在 onMounted 里无条件调用）；请求失败时清掉 data，
 * 让侧栏落到 `classCategorys` 的空数组兜底，也就是「暂无课程分类」空状态。
 */
const categoryRequest = useRequest(() => getClassCategorys(), {
  // 包一层箭头函数（而不是直接写 `formatResult: unwrapData`）：
  // 直接引用泛型函数时，只要同时传了 onSuccess，TData 就会退化成 `{}`
  formatResult: (res) => unwrapData(res),
  onSuccess: (list) => {
    // 接口返回的 CourseCategory 与 dataCache 的 CategoryNode 同形（都带 children），直接存
    dataCache.setCourseClassDataes(list ?? [])
    maybeOpenInterestDialog()
  },
  onError: () => {
    // 错误提示由拦截器统一负责，这里只保证不白屏
    categoryRequest.mutate(undefined)
  },
})
const { loading: categoryLoading } = categoryRequest
/** 分类树（侧栏）；data 首屏是 undefined，沿用空数组兜底 */
const classCategorys = computed<CategoryNode[]>(() => categoryRequest.data.value ?? [])

/**
 * 三个推荐位：各自独立请求，失败时按空数组处理，
 * 避免一个接口挂掉拖垮首屏（老项目 `fetchRecommend` 里逐个 catch 的写法）。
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

/** 新课推荐（推荐位 free）；data 首屏是 undefined，沿用空数组兜底 */
const freeClassData = computed<CourseCardData[]>(() => freeRequest.data.value ?? [])
/** 精品好课（推荐位 best） */
const goodClassData = computed<CourseCardData[]>(() => bestRequest.data.value ?? [])
/** 精品新课（推荐位 new） */
const newClassData = computed<CourseCardData[]>(() => newRequest.data.value ?? [])

/** 三个推荐位任意一个还在请求中就显示骨架屏（与老项目 Promise.all 期间的 loading 等价） */
const recommendLoading = computed(() => freeLoading.value || bestLoading.value || newLoading.value)

/**
 * 我的兴趣（二级分类）。
 *
 * 老项目：请求成功且列表为空时自动弹「设置学习兴趣」；
 * 请求失败只提示、不弹窗（后端不可用时不会弹出一个空弹窗），这里保持一致。
 *
 * 用 `manual: true`：只在登录后拉取（原来在 onMounted 里判断），
 * 且保存兴趣后要再拉一次；不能用 `ready`，否则登录态一变 hook 会自己补发请求，
 * 那不是老项目的行为。
 */
const interestRequest = useRequest(() => getInterests(), {
  // 同上：带 onSuccess 时必须包一层箭头函数，否则 data 会退化成 `{}`
  formatResult: (res) => unwrapData(res),
  manual: true,
  onSuccess: (list) => {
    const items = list ?? []
    interestCatch.value = items.map((item) => item.id)
    // 只有请求真的回来了才参与「没选过兴趣就自动弹窗」的判断：
    // 老项目接口报错时只弹提示，不弹设置弹窗
    interestLoaded.value = true
    maybeOpenInterestDialog()
  },
  onError: () => {
    interestCatch.value = []
    interestRequest.mutate(undefined)
    maybeOpenInterestDialog()
  },
})
const { run: loadInterests } = interestRequest
/** 我的兴趣（二级分类）；data 首屏是 undefined，沿用空数组兜底 */
const interest = computed<InterestTag[]>(() => interestRequest.data.value ?? [])

/** 已保存的兴趣 id，作为弹窗的初始选中值 */
const interestIds = computed(() => interest.value.map((item) => item.id))

/**
 * 「还没选过兴趣」时自动弹设置弹窗（老项目行为）。
 *
 * 分类与兴趣是两个并行请求，弹窗内容要用分类，所以两个都到齐了再判断，
 * 避免谁先返回导致弹窗时有时无。
 */
const maybeOpenInterestDialog = (): void => {
  if (!userStore.isLogin() || interestDialog.value) return
  if (!interestLoaded.value || classCategorys.value.length === 0) return
  if (interest.value.length > 0) return
  showInterestDialog()
}

/** 打开「修改兴趣」弹窗 */
const openInterestDialog = (): void => {
  interestCatch.value = [...interestIds.value]
  showInterestDialog()
}

/** 弹窗里的选择结果（CheckInterest 每次点选都会抛上来） */
const setInterestList = (ids: Id[]): void => {
  interestCatch.value = ids
}

/**
 * 保存兴趣：动作请求，结果只用来弹提示 / 关弹窗 / 重拉兴趣，直接调接口。
 * 老项目本来就没有提交锁，这里也不引入（整组件一把锁会连带丢掉其它点击，属于行为变化）。
 */
const saveInterest = async (): Promise<void> => {
  const ids = interestCatch.value
  if (ids.length === 0) {
    getToast()?.add({
      severity: 'warn',
      summary: t('common.tip'),
      detail: t('main.interestRequired'),
      life: 3000,
    })
    return
  }

  try {
    // 接口只收一个「兴趣 id 数组」（后端是 query 参数 List<Long>），不是 { interests } 对象
    const res = await setInterests(ids)
    // 失败文案由拦截器统一提示，这里不重复弹
    if (res?.code !== 200) return
    getToast()?.add({
      severity: 'success',
      summary: t('common.tip'),
      detail: t('main.interestSaved'),
      life: 3000,
    })
    hideInterestDialog()
    // 老项目这里 await loadInterests()；弹窗已经关掉，重新拉取不需要阻塞保存流程
    loadInterests()
  } catch {
    // 拦截器已统一提示
  }
}

/** 滚动超过一屏后展示「回到顶部」 */
const onScroll = (): void => {
  setShowBacktop(window.scrollY > 400)
}

/** 回到顶部 */
const backToTop = (): void => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// ============================================================
//  GSAP 动效
// ============================================================

/** 整页作用域根（限定 ScrollTrigger 的观察范围，避免影响其它页面） */
const pageRoot = ref<Element | null>(null)

/**
 * 各区块进入视口时淡入上移。
 *
 * <p><b>为什么用 `[data-reveal-item]` 标记而不是给每个区块各写一次</b>：
 * composable 内部用 `gsap.context()` 把这一批动画收进同一个作用域，
 * 卸载时一次 `revert()` 全部清掉（含 ScrollTrigger 与内联样式）——
 * 这是避免"路由切走后残留监听导致鬼畜动效 / 内存泄漏"的关键路径。</p>
 *
 * <p>`source` 传的是推荐位数据：数据到达时列表高度会变，ScrollTrigger 缓存的偏移
 * 需要跟着刷新（composable 里会调 `refreshScrollTriggers`）。三个推荐位都算进去，
 * 漏掉谁就会出现"那批元素渲染出来了却没人给它建动画"。</p>
 */
useStaggerReveal('[data-reveal-item]', {
  root: pageRoot,
  source: computed(
    () =>
      `${freeClassData.value.length}-${goodClassData.value.length}-${newClassData.value.length}`,
  ),
  y: 26,
  stagger: 0.08,
  duration: 0.55,
})

/** 三个推荐位的课程卡片：错峰出现（每块 4 张，卡片之间 0.06s） */
useStaggerReveal('[data-reveal-card]', {
  root: pageRoot,
  // 三个推荐位是三个独立请求，任何一个后到都会让卡片"凭空出现"：
  // 把三者的条数都算进变化信号，才能保证最后到达的那批也能拿到入场动效
  source: computed(
    () =>
      `${freeClassData.value.length}-${goodClassData.value.length}-${newClassData.value.length}`,
  ),
  y: 30,
  stagger: 0.06,
})

/**
 * 兴趣模块右侧的课程行：单独一组（它们只在登录且选过兴趣时才渲染，
 * 与推荐位卡片的数量和出现时机都不一样，混在一个时间线里节奏会很怪）。
 */
useStaggerReveal('[data-reveal-interest]', {
  root: pageRoot,
  source: computed(() => interest.value.length),
  y: 16,
  stagger: 0.04,
  duration: 0.4,
})

onMounted(() => {
  // 分类与三个推荐位由 useRequest 自动执行，这里只剩需要条件的兴趣请求
  //
  // 老项目这里 await isLogin() 会顺手刷新 token；本项目没有 token 直接跳过，
  // 避免后端不可用时白发一次刷新请求
  if (userStore.isLogin()) loadInterests()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <!-- pageRoot：GSAP 区块入场动效的观察范围 -->
  <div :ref="(el) => (pageRoot = el as Element | null)">
    <!-- 分类侧栏 + 轮播 -->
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

      <!-- B 站风格差分图轮播：5s 沿用老项目的 autoplay 间隔 -->
      <DiffSwiper :data="imags" :interval="5000" />
    </div>

    <!-- 兴趣模块：登录且已选过兴趣才展示 -->
    <div v-if="interest.length > 0" class="container" data-reveal-item>
      <Interest :data="interest" @set-interest="openInterestDialog" />
    </div>

    <!-- 新课推荐 -->
    <div class="bg-white pt-30px" data-reveal-item>
      <OpenClass
        class="container"
        :title="t('main.newCourse')"
        :data="freeClassData"
        :loading="recommendLoading"
      />
    </div>

    <!--
      广告位：老项目是 1152~2560px 的定高横幅，这里改成整宽裁切，窄屏不塌。

      ⚠️ `transition-opacity` / `hover:opacity-92` 必须放在**内层 `<img>`** 上，
      不能放在这层容器上。容器带 `data-reveal-item`，它的 `opacity` 是**由 GSAP 补间**的
      （入场动效补的是 `autoAlpha`）；此时容器上再挂一个 CSS `transition: opacity`
      就等于两个东西抢同一个属性 —— 实测后果是**补间被中断、并把那一刻的半透明当成终态**：

          容器的 inline opacity 卡在 0.2244，滚进视口、等 3 秒都纹丝不动，
          而这层底下是白色页面 → 整条横幅看起来"泛白"，
          且 `data-reveal-done` 已经打上，`collect()` 再也不会收它 ⇒ **永久卡住**。

      同一页另外 3 个带 `data-reveal-item` 的元素全都没有这个 transition，实测 opacity 都是 1；
      `classList/index.vue` 里那处广告位也没加它。所以这条不是"感觉上不干净"，是实测出来的冲突。
    -->
    <div class="h-72px w-full cursor-pointer overflow-hidden max-md:h-48px" data-reveal-item>
      <img
        :src="advanceImage"
        alt=""
        class="h-full w-full object-cover transition-opacity duration-200 hover:opacity-92"
      />
    </div>

    <!-- 精品好课 -->
    <div class="pt-30px" data-reveal-item>
      <OpenClass
        class="container"
        :title="t('main.bestCourse')"
        :data="goodClassData"
        :loading="recommendLoading"
      />
    </div>

    <!-- 精品新课 -->
    <div class="pt-30px" data-reveal-item>
      <OpenClass
        class="container"
        :title="t('main.newBestCourse')"
        :data="newClassData"
        :loading="recommendLoading"
      />
    </div>

    <!-- 右下角悬浮：优惠券 + 回到顶部 -->
    <div class="fixed bottom-20vh right-0 z-40 flex flex-col items-center gap-10px pr-8px">
      <router-link
        to="/main/coupon"
        class="block transition-transform duration-200 hover:scale-106 motion-reduce:transition-none"
        :title="t('main.coupon')"
      >
        <img
          :src="couponImage"
          :alt="t('main.coupon')"
          class="h-60px w-60px object-contain md:(h-90px w-90px)"
        />
      </router-link>

      <!-- 回到顶部：改为矢量箭头（省一次图片请求，hover 反馈也更一致） -->
      <button
        v-show="showBacktop"
        type="button"
        class="flex h-40px w-40px cursor-pointer items-center justify-center rounded-full border border-solid border-surface-3 bg-white text-ink-2 shadow-[0_4px_16px_-6px_rgba(25,35,43,0.28)] transition-[color,transform,box-shadow] duration-200 hover:(text-main shadow-[0_8px_20px_-8px_rgba(32,128,247,0.55)]) active:scale-94 motion-reduce:transition-none"
        :title="t('main.backToTop')"
        :aria-label="t('main.backToTop')"
        @click="backToTop"
      >
        <svg
          class="h-18px w-18px"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 19V5" />
          <path d="M5 12l7-7 7 7" />
        </svg>
      </button>
    </div>

    <!-- 兴趣设置弹窗 -->
    <Dialog
      :visible="interestDialog"
      :closable="false"
      modal
      :style="{ width: '80%' }"
      @update:visible="setInterestDialogVisible"
    >
      <template #header>
        <div
          class="flex w-full flex-col gap-10px border-b-2 border-solid border-surface-2 pb-20px md:(flex-row items-center justify-between)"
        >
          <div class="flex flex-col gap-4px md:(flex-row items-baseline gap-10px)">
            <span class="text-20px font-600 text-ink md:text-28px">
              {{ t('main.interestDialogTitle') }}
            </span>
            <span class="ft-cl-des">{{ t('main.interestDialogSubtitle') }}</span>
          </div>
          <div class="flex shrink-0 gap-15px md:w-250px">
            <span class="bt-grey" @click="hideInterestDialog">{{ t('main.chooseLater') }}</span>
            <span class="bt" @click="saveInterest">{{ t('common.save') }}</span>
          </div>
        </div>
      </template>

      <CheckInterest
        :data="classCategorys"
        :init-value="interestCatch"
        @set-interest-list="setInterestList"
      />
    </Dialog>
  </div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
