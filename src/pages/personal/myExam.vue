<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '我的考试 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心我的考试，查看Java、前端、Python等IT课程的考试记录与成绩。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myExam' }],
})
</script>

<template>
  <div id="personal_MyExam"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
