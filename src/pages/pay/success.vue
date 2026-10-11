<script setup lang="ts">
/**
 * 支付成功（迁移自 tj-protal/src/pages/pay/success.vue）
 *
 * 老项目这一页是空壳：订单号写死在模板里（`订单ID ：202203071921003`），
 * `onMounted` 里什么都没有，只有一个跳 `/personal/main/myOrder` 的按钮。
 * 这里按「支付成功」场景补齐实现：
 *   - 从 `route.query.order` 取订单 id（契约见 docs/migration-conventions.md 第 8 节）；
 *   - 用 `getOrderDetails` 拉订单号与实付金额：`OrderVO` 里订单号就是 `id`、实付是 `realAmount`
 *     （退而取明细合计 `totalAmount`），**没有** `orderNo` / `payAmount` 字段；
 *   - 失败时降级为「订单号=query 里的 id」，后端不可用也不会白屏；
 *   - 给出「查看订单 /personal/myOrder」「继续学习 /learning」「继续逛课程 /classSearch」入口；
 *   - 订单详情交给 `useRequest`（`formatResult: unwrapData` 解包），loading / data / error 由 hook 管理。
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useRequest } from 'vue-hooks-plus'

import Skeleton from 'primevue/skeleton'

import { getOrderDetails } from '@/api/order'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import iconSuccess from '@/assets/icon_success.png'
import { usePageSeo } from '@/composables/usePageSeo'
import { amountConversion } from '@/utils/tool'

const route = useRoute()
const router = useRouter()

// ===== 计算属性 =====
/**
 * 当前订单 id（`?order=<订单id>`）。
 *
 * query 里是字符串，而它本身就是订单 id：后端保留 `BrowserCompatible`，雪花 id 是字符串，
 * `Number()` 会截断成另一个订单号，所以**原样保留**（取不到时空串）。
 */
const orderId = computed<Id>(() => {
  const raw = route.query.order
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' ? value : ''
})

/**
 * 订单 id 是否就绪：没有订单号就不请求（等价重构前函数开头的提前 return）。
 * `Number()` 只用于「是不是正数」的判断，不拿结果当 id 用。
 */
const orderIdReady = computed<boolean>(() => {
  const numeric = Number(orderId.value)
  return Number.isFinite(numeric) && numeric > 0
})

// ===== 数据请求 =====
/**
 * 拉取订单详情，补齐订单号与金额。
 * 原来在 onMounted 里按订单号有无决定是否请求 → 这里用 `ready` 表达同一条件；
 * 后端不可用时 data 停在 undefined，展示退回 query 里的订单 id（等价重构前的降级）。
 */
const { data: orderData, loading } = useRequest(() => getOrderDetails(orderId.value), {
  ready: orderIdReady,
  formatResult: unwrapData,
  onError: () => {
    // 拦截器已统一 toast；这里降级为只展示 query 里的订单 id
  },
})

/** 订单号：`OrderVO` 的订单号就是主键 `id`（后端没有 `orderNo` 字段） */
const orderNo = computed<string>(() =>
  orderData.value?.id === undefined ? '' : String(orderData.value.id),
)

/** 实付金额，单位：分（`OrderVO` 没有 `payAmount`：实付是 realAmount，退而取明细合计） */
const payAmount = computed<number>(
  () => orderData.value?.realAmount ?? orderData.value?.totalAmount ?? 0,
)

/** 展示用订单号：接口没返回就用订单 id */
const displayOrderNo = computed<string>(() => orderNo.value || String(orderId.value) || '—')

/** 展示用金额（元） */
const payAmountText = computed<string>(() => amountConversion(payAmount.value))

// ===== 交互 =====
/** 查看订单 */
const goOrder = (): void => {
  router.push('/personal/myOrder')
}

/** 继续学习 */
const goLearning = (): void => {
  router.push('/learning')
}

/** 继续逛课程 */
const goClassSearch = (): void => {
  router.push('/classSearch')
}

// ===== SEO =====
// 支付结果页属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: '支付成功',
  description: '天机学堂订单支付成功，可查看订单详情，继续学习Java、前端、Python等IT课程。',
  canonicalPath: '/pay/success',
  indexing: 'protected',
})
</script>

<template>
  <div class="container mt-20px">
    <div class="fx-cl-ct mb-40px rounded-8px bg-white px-16px py-40px md:py-60px">
      <img :src="iconSuccess" alt="" class="h-56px w-56px md:h-72px md:w-72px" />

      <div class="mt-20px text-20px font-600 md:mt-30px md:text-24px">支付成功</div>

      <!-- 订单信息：加载中先占位，避免出现半截数字 -->
      <div v-if="loading" class="mt-10px flex flex-col items-center gap-8px">
        <Skeleton width="180px" height="1rem" />
        <Skeleton width="120px" height="1rem" />
      </div>
      <template v-else>
        <div class="mt-10px text-14px text-ink-3">
          订单号：<span class="text-ink-2">{{ displayOrderNo }}</span>
        </div>
        <div v-if="payAmount > 0" class="mt-4px text-14px text-ink-3">
          实付金额：<span class="text-danger">￥ {{ payAmountText }}</span>
        </div>
      </template>

      <!-- 下一步入口 -->
      <div class="mt-24px flex flex-wrap items-center justify-center gap-12px">
        <div class="bt h-36px w-122px text-14px leading-36px" @click="goOrder">查看订单</div>
        <div class="bt bt-grey1 h-36px w-122px text-14px leading-36px" @click="goLearning">
          继续学习
        </div>
        <div class="bt bt-grey1 h-36px w-122px text-14px leading-36px" @click="goClassSearch">
          继续逛课程
        </div>
      </div>

      <p class="mt-16px px-16px text-center text-12px text-ink-4 md:text-14px">
        支付结果以「我的订单」中的订单状态为准，若长时间未更新请稍后刷新。
      </p>
    </div>
  </div>
</template>
