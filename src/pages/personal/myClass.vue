<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '我的课程 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心我的课程，查看最近学习、学习计划与已购Java、前端、Python等IT课程。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myClass' }],
})
</script>

<template>
  <div id="personal_MyClass"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
