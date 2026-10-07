<script setup lang="ts">
import { ref } from 'vue'
import { useHead } from '@unhead/vue'
import moment from 'moment'

const couponData = ref([])

useHead({
  title: '优惠券领取 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '领取天机学堂课程优惠券，覆盖Java、前端、Python、大数据、人工智能等热门IT课程，黑马程序员名师授课，实战驱动，助力高薪就业。',
    },
    {
      name: 'keywords',
      content: '天机学堂优惠券,黑马程序员优惠码,IT课程优惠,在线教育优惠券',
    },
    // 优惠券是时效性内容，允许索引但 follow 链接
    { name: 'robots', content: 'index, follow' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: '优惠券领取 - 天机学堂' },
    {
      property: 'og:description',
      content: '领取天机学堂课程优惠券，覆盖Java、前端、Python等热门IT课程。',
    },
    { property: 'og:url', content: 'https://你的域名/main/coupon' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/main/coupon' }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '天机学堂优惠券',
        itemListElement: couponData.value.slice(0, 20).map((item, i: number) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'Offer',
            name: item.name,
            description: item.rule,
            // 折扣券和满减券的展示不同
            ...(item.discountType === 2 || item.discountType === 5
              ? {
                  // 折扣，如 8.5 折 → 折扣率 0.85
                  discount: (item.discountValue / 100).toFixed(2),
                }
              : {
                  // 满减金额
                  price: (item.discountValue / 100).toFixed(2),
                  priceCurrency: 'CNY',
                }),
            // 有效期
            ...(item.termDays
              ? {}
              : {
                  validThrough: moment(item.termEndTime).format('YYYY-MM-DDTHH:mm:ss'),
                }),
            availability:
              item.received || !item.available
                ? 'https://schema.org/SoldOut'
                : 'https://schema.org/InStock',
          },
        })),
      }),
    },
  ],
})
</script>

<template>
  <div id="main_Coupon"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
