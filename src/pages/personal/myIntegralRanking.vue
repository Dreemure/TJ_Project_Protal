<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '学霸天梯榜 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂学霸天梯榜，查看本赛季与历史赛季积分排名，与同学一起学习Java、前端、Python等IT课程。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myIntegralRanking' }],
})
</script>

<template>
  <div id="personal_MyIntegralRanking"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
