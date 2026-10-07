<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '优惠券使用说明 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂优惠券使用说明：如何获取优惠券、如何使用优惠券、优惠券面额限制、每人可领取数量等常见问题解答。',
    },
    // 当前在 /personal/ 路径下，跟随个人中心统一 noindex
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/main/myCouponExplain' }],
})
</script>

<template>
  <div id="personal_MyCouponExplain"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
