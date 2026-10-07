<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '发布成功 - 天机学堂问答 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '问题发布成功，请耐心等待热心同学解答。天机学堂问答社区覆盖Java、前端、Python、大数据、人工智能等热门技术。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/ask/success' }],
})
</script>

<template>
  <div id="result_Success"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
