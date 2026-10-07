<script setup lang="ts">
import { ref, computed } from 'vue'
import { useHead } from '@unhead/vue'
import type { CartItem } from '@/types/cart'

const carts = ref<CartItem[]>([])
const checkedList = ref<number[]>([])
const checkAll = ref(false)
const isIndeterminate = ref(false)

const totalAmount = computed<number>(() => {
  return carts.value
    .filter((item) => checkedList.value.includes(item.id))
    .reduce((sum, item) => sum + item.nowPrice, 0)
})

useHead({
  title: '我的购物车 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂购物车，管理你选中的Java、前端、Python、大数据、人工智能等IT课程，支持合并下单与优惠券抵扣。',
    },
    // 关键：不索引、不跟踪、不缓存快照
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    // 针对 Google 单独声明
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  // canonical 统一指向购物车入口
  link: [{ rel: 'canonical', href: 'https://你的域名/cart' }],
})
</script>

<template>
  <div id="pay_Carts"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
