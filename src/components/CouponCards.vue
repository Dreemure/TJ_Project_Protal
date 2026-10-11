<script setup lang="ts">
/**
 * 优惠券卡片（迁移自 tj-protal/src/components/CouponCards.vue）
 *
 * 组件一次渲染整份券列表：外层容器两列铺开，md 以下降为单列。
 * 面额区背景是设计稿切图（左边缘做了缺口造型），所以左边框要去掉，
 * 否则会多出一条直线把造型盖住。
 */
import dayjs from 'dayjs'
import { useRouter } from 'vue-router'

import couponBg from '@/assets/bg_yhq1.png'
import type { CouponCardData } from '@/components/types'

withDefaults(
  defineProps<{
    /** 券列表 */
    data?: CouponCardData[]
    /** 券状态（沿用老项目的 type）：1 未使用，只有未使用的券才展示「去使用」 */
    type?: number
  }>(),
  {
    data: () => [],
    type: 1,
  },
)

const router = useRouter()

/** 面额区背景图；切图需要按容器铺满并左对齐（等价于老项目的 background: left center / cover） */
const bgStyle = { backgroundImage: `url(${couponBg})` }

/** 满减类券：1 每满减 / 3 无门槛 / 4 满减 —— 展示「￥ 面额」 */
const isAmountCoupon = (discountType?: number): boolean =>
  discountType === 1 || discountType === 3 || discountType === 4

/** 折扣类券：2 / 5 —— 展示「X 折」 */
const isDiscountCoupon = (discountType?: number): boolean =>
  discountType === 2 || discountType === 5

/** 面额（分 → 元），老项目直接整除不做补零，保持一致 */
const amountOf = (item: CouponCardData): number => (item.discountValue ?? 0) / 100

/** 折扣值（10 倍值 → 折），如 85 → 8.5 */
const rateOf = (item: CouponCardData): number => (item.discountValue ?? 0) / 10

/**
 * 有效日期：优先固定天数，其次到期时间。
 * 老项目这里不判断空值直接 moment(undefined).format()，会渲染出 Invalid Date；
 * 后端不可用或字段缺失时给一个安全文案兜底。
 */
const termText = (item: CouponCardData): string => {
  if (item.termDays) return `${item.termDays}天`

  const end = dayjs(item.termEndTime)
  if (item.termEndTime && end.isValid()) {
    // 老项目用的是 12 小时制 hh，这里改成 24 小时制 HH，避免出现「下午 3 点显示 03」
    return end.format('YYYY-MM-DD HH:mm:ss')
  }

  return '长期有效'
}

/** 去使用：老项目跳 /search/index，本项目搜索页是 /classSearch */
const goSearch = (): void => {
  router.push('/classSearch')
}
</script>

<template>
  <div class="flex w-full flex-wrap justify-between">
    <div
      v-for="(item, index) in data"
      :key="item.id ?? index"
      class="mb-30px flex w-[calc(50%-18px)] border-y border-r border-solid border-ink-5 bg-white rounded-8px max-md:w-full"
    >
      <!-- 面额区：满减类 -->
      <div
        v-if="isAmountCoupon(item.discountType)"
        class="fx-cl-ct h-124px w-138px shrink-0 bg-cover bg-left bg-no-repeat ft-12 ft-wt-400 ft-cl-wt"
        :style="bgStyle"
      >
        <div>
          ￥
          <em class="not-italic text-42px ft-wt-600">{{ amountOf(item) }}</em>
        </div>
        <div class="px-15px text-center">{{ item.rule }}</div>
      </div>

      <!-- 面额区：折扣类 -->
      <div
        v-else-if="isDiscountCoupon(item.discountType)"
        class="fx-cl-ct h-124px w-138px shrink-0 bg-cover bg-left bg-no-repeat ft-12 ft-wt-400 ft-cl-wt"
        :style="bgStyle"
      >
        <div>
          <em class="not-italic text-42px ft-wt-600">{{ rateOf(item) }}</em>
          折
        </div>
        <div class="px-15px text-center">{{ item.rule }}</div>
      </div>

      <!-- 券信息 -->
      <div
        class="flex flex-1 flex-col justify-center pl-25px pr-10px text-left ft-12 leading-28px max-md:pl-15px"
      >
        <div class="marg-bt-15 text-18px ft-wt-500">{{ item.name }}</div>
        <div>
          <em class="not-italic ft-cl-des">适用平台：</em>
          {{ item.specific ? '限定分类' : '全部课程' }}
        </div>
        <div>
          <em class="not-italic ft-cl-des">有效日期：</em>
          {{ termText(item) }}
        </div>
      </div>

      <!-- 操作区：仅未使用的券给「去使用」 -->
      <div v-if="type === 1" class="fx-ct shrink-0 pr-20px">
        <span
          class="bt h-28px min-w-80px rounded-28px! px-15px! text-12px! leading-28px!"
          @click="goSearch"
        >
          去使用
        </span>
      </div>
    </div>
  </div>
</template>
