<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '订单详情 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心订单详情，查看订单进度、课程信息、支付金额与退款申请记录。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/myOrderDetail' }],
})
</script>

<template>
  <div id="personal_MyOrderDetails"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
