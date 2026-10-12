<script setup lang="ts">
/**
 * 课程列表页（迁移自 tj-protal/src/pages/classList/index.vue）
 *
 * 结构：分类侧栏 + 轮播 → 直播公开课 → 新课推荐 → 广告位 → 精品好课。
 *
 * 老项目的问题（已修）：
 *   1. 三个模块全都用 `freeClassData` 渲染同一批数据，另外两个「取数函数」其实是
 *      复制粘贴的 `getClassCategorys`，从没被调用过；这里按模块标题分别取
 *      free / new / best 三个推荐位；
 *   2. 老项目用的 `getFreeClassList`（旧接口）在本项目已合并为
 *      `getRecommendClassList(type)`；
 *   3. 补上 loading 骨架屏与空状态（后端不可用时不白屏）。
 */
import { computed, ref } from 'vue'
import { useRequest } from 'vue-hooks-plus'

import { getClassCategorys, getRecommendClassList } from '@/api/class'
import { unwrapData } from '@/api/types'
import advanceImage from '@/assets/adv.png'
import banner1 from '@/assets/banner1.jpg'
import banner2 from '@/assets/banner2.jpg'
import banner3 from '@/assets/banner3.jpg'
import ClassCategory from '@/components/ClassCategory.vue'
import Empty from '@/components/Empty.vue'
import type { CategoryNode, CourseCardData } from '@/components/types'
import { absoluteUrl, itemListJsonLd } from '@/config/seo'
import { usePageSeo } from '@/composables/usePageSeo'
import { useI18n } from '@/locales'

import OpenClass from './components/OpenClass.vue'
import Swiper from './components/Swiper.vue'

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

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
</script>

<template>
  <div>
    <!-- 分类侧栏 + 轮播 -->
    <div class="container flex py-20px max-md:(flex-col gap-12px py-12px)">
      <div
        class="relative z-9 h-388px w-236px shrink-0 rounded-8px bg-white max-md:(h-auto w-full)"
      >
        <div v-if="categoryLoading" class="h-388px w-full animate-pulse rounded-8px bg-surface-2" />
        <div v-else-if="classCategorys.length === 0" class="h-388px w-full">
          <Empty :desc="t('common.emptyCategory')" />
        </div>
        <ClassCategory v-else :data="classCategorys" />
      </div>

      <Swiper :data="imags" />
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

    <!-- 广告位：老项目是 1152~2560px 的定高横幅，这里改成整宽裁切，窄屏不塌 -->
    <div class="h-72px w-full cursor-pointer overflow-hidden max-md:h-48px">
      <img :src="advanceImage" alt="" class="h-full w-full object-cover" />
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
