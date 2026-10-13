<script setup lang="ts">
/**
 * 课程区块（迁移自 tj-protal/src/pages/main/components/OpenClass.vue）
 *
 * 主标题 + 课程卡片栅格，首页的「新课推荐 / 精品好课 / 精品新课」共用。
 *
 * 老项目没有 loading 与空状态（接口没回来时区块一片空白），这里补上骨架屏与 Empty。
 *
 * 本轮变化：
 *   1. 加载态从"四个灰块"换成 `SkeletonCourseGrid` —— 形状与真实卡片对齐
 *      （封面高度 / 文本行数 / 栅格列数一致），数据到达时不跳动；
 *   2. 卡片加 `data-reveal-card` 标记：由页面的 `useStaggerReveal` 统一做错峰入场，
 *      组件本身不认识 GSAP（保持它是个纯展示组件，也便于在别处复用）。
 */
import { computed } from 'vue'

import ClassCards from '@/components/ClassCards.vue'
import Empty from '@/components/Empty.vue'
import MainTitle from '@/components/MainTitle.vue'
import SkeletonCourseGrid from '@/components/SkeletonCourseGrid.vue'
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
const titleText = computed(() => props.title || t('main.moduleTitle'))
</script>

<template>
  <!-- 老项目用 flex + calc(25% - 15px) 拼 4 列；这里改成栅格，md 以下自动降列 -->
  <div class="pb-40px max-md:pb-24px">
    <MainTitle class="marg-bt-20" :title="titleText" />

    <!-- 加载中：骨架屏（条数与真实推荐位一致，移动端不裁剪 —— 少画会让加载完的页面长高） -->
    <SkeletonCourseGrid v-if="loading" :count="4" />

    <!-- ClassCards 自带 w-23%（老项目是 flex 一行四个），放进栅格后必须让它铺满单元格 -->
    <div
      v-else-if="data.length > 0"
      class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1"
    >
      <!--
        ⚠️ `[&>*]:w-full!` 必须写在**卡片外层这个 div** 上，不能写在栅格上：
        `[&>*]` 选的是"自己的直接子元素"，写在栅格上选中的是外层 div（本来就是满宽），
        真正的卡片是它的孙子，`w-[23%]` 依然生效 —— 卡片会被压成单元格的 23% 宽
        （桌面 273px 的格子里只有 63px 宽的卡片，文字一个字符一行）。
      -->
      <div
        v-for="(item, index) in data"
        :key="item.id ?? index"
        data-reveal-card
        class="rounded-8px transition-[transform,box-shadow] duration-250 [&>*]:w-full! hover:(translate-y--4px shadow-[0_10px_24px_-10px_rgba(25,35,43,0.28)]) motion-reduce:transition-none"
      >
        <ClassCards :data="item" />
      </div>
    </div>

    <Empty v-else />
  </div>
</template>
