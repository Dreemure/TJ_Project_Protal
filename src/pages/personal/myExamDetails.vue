<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '考试批阅 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心考试批阅，查看Java、前端、Python等IT课程的答题详情、得分与答案解析。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myExamDetail' }],
})
</script>

<template>
  <div id="personal_MyExamDetails"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
