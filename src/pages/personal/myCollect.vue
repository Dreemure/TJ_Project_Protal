<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '我的收藏 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心我的收藏，查看你收藏的Java、前端、Python等IT课程。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myCollect' }],
})
</script>

<template>
  <div id="personal_MyCollect"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
