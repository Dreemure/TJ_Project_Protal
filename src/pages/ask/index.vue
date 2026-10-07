<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '发布问题 - 天机学堂 | 在线IT职业教育问答社区',
  meta: [
    {
      name: 'description',
      content:
        '在天机学堂发布你的IT技术问题，获取Java、前端、Python、大数据、人工智能等课程的专业解答。与黑马程序员名师和同学互动交流，快速解决学习难题。',
    },
    {
      name: 'keywords',
      content: '天机学堂提问,IT技术问答,Java问题,前端提问,黑马程序员社区,在线教育问答',
    },
    // 如果希望该页面不被搜索引擎索引，可加上：
    {
      name: 'robots',
      content: 'noindex, nofollow',
    },
  ],
  link:[

  ]
})
</script>

<template>
  <div id="ask_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss">
</style>
