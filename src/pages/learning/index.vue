<script setup lang="ts">
import { ref } from "vue"
import { useHead } from "@unhead/vue"

import type { LearningClassDetail, CurrentPlayData } from '@/types/courseLearning'

const learningClassDetails = ref<LearningClassDetail | Record<string, never>>({})
const currentPlayData = ref<CurrentPlayData | Record<string, never>>({})

useHead(() => {
  const courseName = learningClassDetails.value?.name || ''
  const sectionName = currentPlayData.value?.sectionName || ''

  // 标题只作为站内标签页显示用，不会被搜索引擎收录
  const title = sectionName
    ? `${sectionName} - 课程学习 - 天机学堂`
    : '课程学习 - 天机学堂 | 黑马程序员旗下IT职业教育'

  return {
    title,
    meta: [
      // 关键：不索引、不跟踪、不缓存快照
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
      // 针对 Google 单独声明，兼容性更好
      { name: 'googlebot', content: 'noindex, nofollow' },
      {
        name: 'description',
        content:
          '天机学堂课程学习页面，包含视频播放、课程目录、问答与笔记功能。',
      },
    ],
    // canonical 统一指向学习页入口，避免参数污染
    link: [{ rel: 'canonical', href: 'https://你的域名/learn' }],
  }
})
</script>

<template>
  <div id="learning_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
