<script setup lang="ts">
import { ref, computed } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import type { OrderInfo, PayMethod, PayResult } from '@/types/payment'

const route = useRoute()

// ===== 状态 =====
const orderInfo = ref<OrderInfo | null>(null)
const payMethodList = ref<PayMethod[]>([])
const payMethod = ref<PayMethod>({
  id: 0,
  name: '',
  channelIcon: '',
  channelCode: '',
})
const dialogVisible = ref<boolean>(false)
const qrCodeUrl = ref<string>('')

// ===== 计算属性 =====
const amountText = computed<string>(() => {
  if (!orderInfo.value) return '0.00'
  return (orderInfo.value.payAmount / 100).toFixed(2)
})

// ===== SEO =====
useHead({
  title: '支付订单 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂订单支付页面，支持微信支付、支付宝等主流支付方式，安全完成Java、前端、Python等IT课程购买。',
    },
    // 关键：不索引、不跟踪、不缓存快照
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    // 针对 Google 单独声明
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/payment' }],
})
</script>

<template>
  <div id="pay_Payment"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
