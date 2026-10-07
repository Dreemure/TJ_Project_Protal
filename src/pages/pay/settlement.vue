<script setup lang="ts">
import { useHead } from '@unhead/vue'

// ===== SEO =====
useHead({
  title: '订单结算 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂订单结算页面，确认Java、前端、Python等IT课程订单，选择优惠券后完成支付。',
    },
    // 关键：不索引、不跟踪、不缓存快照
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    // 针对 Google 单独声明
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/pay/settlement' }],
})

</script>

<template>
  <div id="pay_Settlement"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
