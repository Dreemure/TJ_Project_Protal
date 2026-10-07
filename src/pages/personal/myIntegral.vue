<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '我的积分 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心我的积分，查看每日签到打卡、积分获取记录与学霸天梯榜排名。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myIntegral' }],
})
</script>

<template>
  <div id="personal_MyIntegral"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
