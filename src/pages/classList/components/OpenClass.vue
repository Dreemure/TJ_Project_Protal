<script setup lang="ts">
/**
 * 课程区块（迁移自 tj-protal/src/pages/classList/components/OpenClass.vue）
 *
 * 主标题 + 课程卡片栅格，课程列表页的「直播公开课 / 新课推荐 / 精品好课」共用。
 * 老项目这里没有 loading 与空状态，接口没回来时区块一片空白，这里补上。
 */
import { computed } from 'vue'

import ClassCards from '@/components/ClassCards.vue'
import Empty from '@/components/Empty.vue'
import MainTitle from '@/components/MainTitle.vue'
import type { CourseCardData } from '@/components/types'
import { useI18n } from '@/locales'

const props = withDefaults(
  defineProps<{
    /** 区块标题 */
    title?: string
    /** 课程列表 */
    data?: CourseCardData[]
    /** 是否请求中 */
    loading?: boolean
  }>(),
  {
    data: () => [],
    loading: false,
  },
)

const { t } = useI18n()

/**
 * 标题兜底。
 *
 * 不能把兜底文案写成 `withDefaults` 的默认值：那份默认值在**模块作用域**求值，
 * 而 `t()` 只在 `setup()` 里可用。各调用方本来都会传 `title`，
 * 这里用 computed 兜住「没传」的情况，保持原来的占位语义。
 */
const titleText = computed(() => props.title || t('classList.moduleTitle'))
</script>

<template>
  <!-- 老项目用 margin-right + flex-wrap 拼一行 4 个；这里改成栅格，md 以下自动降列 -->
  <div class="pb-40px max-md:pb-24px">
    <MainTitle class="marg-bt-20" :title="titleText" />

    <!-- 加载中：4 个占位卡（移动端只留 2 个） -->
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
      v-else-if="data.length > 0"
      class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1 [&>*]:w-full!"
    >
      <ClassCards v-for="(item, index) in data" :key="item.id ?? index" :data="item" />
    </div>

    <Empty v-else />
  </div>
</template>
