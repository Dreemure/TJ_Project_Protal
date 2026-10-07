<script setup lang="ts">
// script setup 内的 SEO 部分
import { useHead } from '@unhead/vue'

useHead({
  title: '404 - 页面不存在 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '抱歉，您访问的页面不存在。返回天机学堂首页，继续浏览Java、前端、Python、大数据、人工智能等热门IT课程。',
    },
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  // 404 不要 canonical，避免把不存在页面声明为规范页
})
</script>

<template>
  <div id="result_404"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
