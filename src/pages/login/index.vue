<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '登录 - 天机学堂 | 黑马程序员旗下在线IT教育平台',
  meta: [
    {
      name: 'description',
      content:
        '登录天机学堂，继续学习Java、前端、Python、大数据、人工智能等热门IT课程，黑马程序员名师指导，实战驱动，助力高薪就业。',
    },
    // 关键：禁止索引
    {
      name: 'robots',
      content: 'noindex, nofollow, noarchive',
    },
    // 防止被当作登录门页
    {
      name: 'googlebot',
      content: 'noindex, nofollow',
    },
  ],
  //  标记该路由地址(不包含任何参数的纯净地址)
  // link: [
  //   {
  //     rel: 'canonical',
  //     href: 'https://你的域名/login',
  //   },
  // ],
})
</script>

<template>
  <div id="login_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss">
</style>
