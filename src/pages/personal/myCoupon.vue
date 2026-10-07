<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '我的优惠券 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心我的优惠券，查看未使用、已使用、已过期优惠券，支持优惠券码兑换。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myCoupon' }],
})
</script>

<template>
  <div id="personal_MyCoupon"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
