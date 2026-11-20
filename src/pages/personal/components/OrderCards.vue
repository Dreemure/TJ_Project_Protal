<script setup lang="ts">
/**
 * 订单里的课程卡片（迁移自 tj-protal/src/pages/personal/components/OrderCards.vue）。
 *
 * 课程名用后端 `OrderDetailVO` 的 `name`（老前端写的 `courseName` 后端不返回）。
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import type { Id } from '@/api/types'
import CourseCover from '@/components/CourseCover.vue'

interface OrderCourseCard {
  /** 课程名 */
  name?: string
  coverUrl?: string
  /** 课程 id（雪花号是字符串，所以是 Id） */
  courseId?: Id
  /** 单价，单位：分 */
  price?: number
}

const props = withDefaults(
  defineProps<{
    data?: OrderCourseCard
  }>(),
  {
    data: () => ({}),
  },
)

const router = useRouter()

const courseName = computed(() => props.data.name ?? '')

/** 价格单位是分，0 视为免费；与老项目展示保持一致 */
const priceText = computed(() => {
  const price = Number(props.data.price ?? 0)
  return price === 0 ? '免费' : `¥${(price / 100).toFixed(2)}`
})

/** 跳课程详情：老项目 /details/index，本项目是 /classDetails（id 原样透传，别数值化） */
const goDetails = (): void => {
  const id = props.data.courseId
  if (id === undefined || id === null) return
  router.push({ path: '/classDetails', query: { id: String(id) } })
}
</script>

<template>
  <div class="flex cursor-pointer items-center py-15px" @click="goDetails">
    <CourseCover
      :src="data.coverUrl"
      lazy
      class="mr-12px h-52px w-84px shrink-0 rounded-8px md:mr-20px md:h-68px md:w-120px"
    />
    <div class="min-w-0 ft-14 leading-24px">
      <p class="break-words ft-16 ft-wt-500">{{ courseName }}</p>
      <p class="text-danger">{{ priceText }}</p>
    </div>
  </div>
</template>
