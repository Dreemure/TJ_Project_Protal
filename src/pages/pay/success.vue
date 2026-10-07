<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '支付成功 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂订单支付成功，可查看订单详情，继续学习Java、前端、Python等IT课程。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/pay/success' }],
})
</script>

<template>
  <div id="pay_Success"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
