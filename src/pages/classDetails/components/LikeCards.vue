<script setup lang="ts">
/**
 * 猜你喜欢（迁移自 tj-protal/src/pages/classDetails/components/LikeCards.vue）
 *
 * 右侧栏的竖排课程卡片，卡片本身用公共组件 ClassCards（type="like"）。
 */
import ClassCards from '@/components/ClassCards.vue'
import type { LikeCardItem } from '@/pages/classDetails/types/courseDetail'

withDefaults(
  defineProps<{
    /** 推荐课程（当前为静态数据，与老项目一致） */
    data?: LikeCardItem[]
  }>(),
  { data: () => [] },
)
</script>

<template>
  <div class="rounded-8px bg-white p-30px max-md:p-15px">
    <div class="mb-10px text-20px font-600">猜你喜欢</div>

    <ClassCards
      v-for="item in data"
      :key="item.id"
      class="mb-20px w-full!"
      type="like"
      :data="item"
    />
  </div>
</template>
