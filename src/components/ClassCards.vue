<script setup lang="ts">
/**
 * 课程展示卡片（迁移自 tj-protal/src/components/ClassCards.vue）
 *
 * 一个组件覆盖三种使用场景，由 type 决定展示哪些字段：
 *   - default：首页 / 课程列表 —— 讲师、节数、学习人数、价格
 *   - search ：课程搜索页 —— 讲师、节数 + 学习人数合并一行、价格
 *   - like   ：详情页猜你喜欢 —— 评分、播放次数、价格
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import type { CourseCardData } from '@/components/types'
import CourseCover from '@/components/CourseCover.vue'
import { sanitizeHtml } from '@/utils/sanitizeHtml'

const props = withDefaults(
  defineProps<{
    /** 课程数据 */
    data?: CourseCardData
    /** 展示形态：default | search | like */
    type?: string
  }>(),
  {
    data: () => ({}),
    type: 'default',
  },
)

const router = useRouter()

const isDefault = computed(() => props.type === 'default')
const isSearch = computed(() => props.type === 'search')
const isLike = computed(() => props.type === 'like')

/** 价格单位是分，0 视为免费；价格可能是字符串（老接口偶发），统一转数字再算 */
const priceValue = computed(() => Number(props.data?.price ?? 0))
const priceText = computed(() =>
  priceValue.value === 0 ? '免费' : `￥ ${(priceValue.value / 100).toFixed(2)}`,
)

const scoreText = computed(() => {
  const score = Number(props.data?.score ?? 0)
  return score > 0 ? (score / 10).toFixed(1) : '暂无评价'
})

/** 课程名，搜索页带 <em> 高亮片段，用 v-html 渲染（已净化） */
const courseName = computed(() => props.data?.name ?? '')
const safeCourseName = computed(() => sanitizeHtml(courseName.value))

/** 跳课程详情：老项目 /details?id=xxx，本项目是 /classDetails?id=xxx */
const goDetails = (): void => {
  const id = props.data?.id
  if (id === undefined || id === null || id === '') return
  router.push({ path: '/classDetails', query: { id: String(id) } })
}
</script>

<template>
  <div
    class="relative w-[23%] cur-pt rounded-8px border border-solid border-ink-5 bg-white ft-12 leading-24px hover:(-top-3px shadow-[0_4px_6px_2px_rgba(108,112,118,0.17)]) max-md:w-full"
    @click="goDetails"
  >
    <!-- 封面：老项目注释说明「暂时不做直播，录播角标先去掉」，迁移时保持无角标 -->
    <CourseCover :src="data.coverUrl" lazy class="h-160px rounded-t-8px max-md:h-180px" />

    <div class="pd-10">
      <!-- 搜索页课程名里的 <em> 高亮由后端片段提供，颜色统一成主题色 -->
      <div
        class="marg-bt-10 ft-14 leading-22px [&_em]:(not-italic text-main)"
        v-html="safeCourseName"
      />

      <div v-if="isDefault || isSearch" class="ft-cl-des">
        <span>讲师：</span>{{ data.teacher }}
      </div>

      <template v-if="isDefault">
        <div class="ft-cl-des"><span>共</span> {{ data.sections }} <span>节</span></div>
        <div class="fx-sb ft-cl-des">
          <span>有{{ data.sold }}人在学习</span>
          <span class="ft-16 ft-cl-err">{{ priceText }}</span>
        </div>
      </template>

      <div v-else-if="isSearch" class="fx-sb ft-cl-des">
        <span>
          共{{ data.sections || 0 }}节
          <em class="relative -top-3px not-italic">.</em>
          有{{ data.sold }}人在学习
        </span>
        <span class="ft-16 ft-cl-err">{{ priceText }}</span>
      </div>

      <template v-else-if="isLike">
        <div class="ft-cl-des"><span>评分：</span> {{ scoreText }}</div>
        <div class="fx-sb ft-cl-des">
          <!-- 老项目 like 形态复用 sections 字段展示播放次数，沿用其字段语义 -->
          <span>{{ data.sections }} 次播放</span>
          <span class="ft-16 ft-cl-err">{{ priceText }}</span>
        </div>
      </template>
    </div>
  </div>
</template>
