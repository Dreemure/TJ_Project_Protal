<script setup lang="ts">
/**
 * 订单结算（迁移自 tj-protal/src/pages/pay/settlement.vue）
 *
 * 与老项目的差异：
 *   1. `el-select` → PrimeVue `Select`；`el-option` 的 label/value 改成 `optionLabel` /
 *      `optionValue`；
 *   2. 字段全部按后端 `OrderConfirmVO` 的真实命名取：优惠方案在 `discounts`（不是 `coupons`），
 *      订单总价是 `totalAmount`（不是 `amount`），订单里的课程在 `courses`
 *      （`OrderCourseVO`：`id` / `name` / `coverUrl` / `price`）；
 *   3. 老项目 `comfirePageInfoHandle` 里直接改写入参对象（污染接口返回数据），
 *      这里改为不可变地生成展示模型；
 *   4. 老项目「去结算」是 div 包 span，可点击区域只有文字，这里整块可点；
 *   5. 补 `loading` 与「课程信息为空」的兜底，后端不可用时不白屏；
 *   6. 确认订单信息是「取数据来渲染」，交给 `useRequest`（`formatResult: unwrapData` 解包）、
 *      loading 由 hook 提供；下单是动作类请求，直接调用接口 + 提交标志防重入。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useRequest } from 'vue-hooks-plus'

import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'

import { confirmOrderInfo, setOrder } from '@/api/order'
import type { CouponDiscountDTO, OrderCourseVO } from '@/api/order'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import { getToast } from '@/utils/primevue-feedback'
import { amountConversion } from '@/utils/tool'
import { clearOrderRequestId, getOrderRequestId } from '@/utils/order-request-id'

const route = useRoute()
const router = useRouter()

// ===== 类型 =====
/** 结算页课程项：后端 `OrderCourseVO` 只有 id / name / coverUrl / price */
interface SettlementCourse {
  id: Id
  courseId: Id
  name: string
  coverUrl: string
  /** 单价，单位：分 */
  price: number
}

/** 结算页优惠方案（后端 `CouponDiscountDTO` 的展示模型） */
interface SettlementCoupon {
  /** 提交给后端的券 id 串，如 "1,2"（叠加券） */
  ids: string
  /** 下拉里展示的文案 */
  rule: string
  /** 优惠金额，单位：分 */
  discountAmount: number
}

/** 结算页订单信息 */
interface SettlementOrderInfo {
  orderId: Id
  courses: SettlementCourse[]
  coupons: SettlementCoupon[]
  /** 订单总价，单位：分 */
  totalAmount: number
}

// ===== 状态 =====
/** 选中的优惠券 ids */
const couponIds = ref('')

// ===== 工具 =====
/**
 * 归一化优惠方案。
 *
 * `CouponDiscountDTO` 的 `ids` 是券 id 数组（叠加券可能多张），`rules` 是规则原文数组；
 * 下拉的 value 用 ids 拼成的字符串，展示文案沿用老项目规则（多张叠加 / 单张）。
 */
const normalizeCoupons = (raw: CouponDiscountDTO[] | undefined): SettlementCoupon[] =>
  (raw ?? []).map((item) => {
    const ids = (item.ids ?? []).join(',')
    const rules = item.rules ?? []
    const discountAmount = Number(item.discountAmount ?? 0) || 0

    const rule =
      rules.length > 1
        ? `叠加${rules.length}券：【优惠${discountAmount / 100}元】`
        : `单券：【${rules[0] ?? '优惠券'}】`

    return { ids, rule, discountAmount }
  })

/** 归一化课程列表：`OrderCourseVO` 的 `id` 就是课程 id */
const normalizeCourses = (raw: OrderCourseVO[] | undefined): SettlementCourse[] =>
  (raw ?? []).map((item, index) => ({
    id: item.id ?? index,
    courseId: item.id ?? index,
    name: item.name,
    coverUrl: item.coverUrl ?? '',
    price: Number(item.price ?? 0) || 0,
  }))
/** 课程展示名 */
const courseName = (course: SettlementCourse): string => course.name || '未命名课程'

/** 课程单价（分） */
const unitPrice = (course: SettlementCourse): number => course.price

// ===== 计算属性 =====
/**
 * 待结算的课程 id（query 契约：`?courseIds=<id,id,...>`）。
 *
 * 课程 id 可能是雪花号，`route.query` 里本来就是字符串，所以**原样保留**（不要 `Number()`，
 * 会截断成另一门课）；只用 `Number()` 做「是不是正数」的合法性过滤，不拿结果当 id 用。
 */
const courseIds = computed<Id[]>(() => {
  const rawIds = route.query.courseIds
  return (Array.isArray(rawIds) ? rawIds.join(',') : (rawIds ?? ''))
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '' && Number.isFinite(Number(id)) && Number(id) > 0)
})

/** 参数里是否带了课程：没带就不发请求 */
const hasCourseIds = computed<boolean>(() => courseIds.value.length > 0)

// ===== 数据请求 =====
/**
 * 下单确认页信息：课程、可用优惠券、订单 id。
 * 原来在 onMounted 里调用（参数缺失时提前 return）→ 这里用 `manual` + `ready` 保持同样的时机与条件；
 * 失败时 data 停在 undefined，页面走「暂无可结算的课程」空状态（等价重构前的 catch 分支）。
 */
const {
  data: orderInfoData,
  loading,
  run: loadOrderInfo,
} = useRequest(() => confirmOrderInfo({ courseIds: courseIds.value }), {
  manual: true,
  ready: hasCourseIds,
  formatResult: unwrapData,
  onError: () => {
    // 拦截器已统一 toast，这里只需保证不崩
  },
})

/** 订单信息（接口返回归一化成展示模型）；`data` 为 undefined 时回落到 null */
const orderInfo = computed<SettlementOrderInfo | null>(() => {
  const data = orderInfoData.value
  if (!data) return null

  return {
    orderId: data.orderId,
    courses: normalizeCourses(data.courses),
    coupons: normalizeCoupons(data.discounts),
    totalAmount: Number(data.totalAmount ?? 0) || 0,
  }
})

onMounted(() => {
  if (!hasCourseIds.value) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '缺少要结算的课程，请先在购物车选择课程',
      life: 3000,
    })
    return
  }
  loadOrderInfo()
})

/** 优惠券列表 */
const coupons = computed<SettlementCoupon[]>(() => orderInfo.value?.coupons ?? [])

/** 已选优惠券对应的优惠金额（分） */
const discountAmount = computed<number>(() => {
  if (!couponIds.value) return 0
  const matched = coupons.value.find((item) => item.ids === couponIds.value)
  return matched ? matched.discountAmount : 0
})

/** 实付金额（元，字符串，最低 0） */
const price = computed<string>(() => {
  const total = orderInfo.value?.totalAmount ?? 0
  return amountConversion(Math.max(total - discountAmount.value, 0))
})

/**
 * 本次结算的幂等请求号：按当前课程列表固定一个值（同一批课程的重试 / 刷新沿用同一个号）。
 * 下单成功后才清掉；失败或超时保留，重试时后端凭它回放原单，不会重复下单。
 */
const orderRequestId = computed<string>(() =>
  courseIds.value.length ? getOrderRequestId(courseIds.value) : '',
)

// 优惠券列表变化后，清掉已经不在列表里的选中值，避免金额与展示不一致
watch(coupons, (list) => {
  if (couponIds.value && !list.some((item) => item.ids === couponIds.value)) {
    couponIds.value = ''
  }
})

// ===== 交互 =====
/** 下单提交中：模板用它做按钮禁用 / 「提交中…」文案，同时充当防重入标志 */
const submitting = ref(false)

/**
 * 下单：成功后带 orderId 去支付页。
 * 下单是动作类请求（拿到结果只跳转，不参与渲染），直接调用接口即可；
 * 「暂无可结算的课程」这类校验提示放在提交标志之外，保持能正常提示。
 */
const orderHandle = async (): Promise<void> => {
  if (!orderInfo.value || orderInfo.value.courses.length === 0) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '暂无可结算的课程',
      life: 3000,
    })
    return
  }
  if (submitting.value) return

  submitting.value = true
  try {
    const courseIdsForOrder = orderInfo.value.courses.map((course) => course.courseId)
    const res = await setOrder({
      courseIds: courseIdsForOrder,
      // 下单必须回传预下单生成的 orderId（后端 `PlaceOrderDTO#orderId` 必填），否则优惠券关联不上
      orderId: orderInfo.value.orderId,
      // 幂等键：同一次结算的重试带同一个请求号，后端回放原单
      requestId: orderRequestId.value || undefined,
      // 券 id 可能是雪花号：拆分后原样提交，不要 Number()（会截断成另一张券）
      couponIds: couponIds.value
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id !== ''),
    })

    const orderId = res?.data?.orderId
    if (orderId) {
      // 只有下单成功才清请求号；失败/超时保留，重试沿用同一个号
      clearOrderRequestId(courseIdsForOrder)
      router.push({ path: '/pay/payment', query: { orderId: String(orderId) } })
    }
  } catch {
    // 拦截器已统一 toast
  } finally {
    submitting.value = false
  }
}

// ===== SEO =====
// 结算页属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: '订单结算',
  description: '天机学堂订单结算页面，确认Java、前端、Python等IT课程订单，选择优惠券后完成支付。',
  canonicalPath: '/pay/settlement',
  indexing: 'protected',
})
</script>

<template>
  <div class="container mt-20px">
    <div class="mb-40px rounded-8px bg-white px-16px py-20px md:p-30px">
      <div class="mb-20px text-18px font-600 md:mb-28px md:text-20px">购买课程</div>

      <!-- 加载中 -->
      <div v-if="loading" class="fx-fd-col gap-16px">
        <div v-for="index in 2" :key="index" class="flex items-center gap-16px">
          <Skeleton width="120px" height="68px" />
          <Skeleton width="45%" height="1rem" />
        </div>
      </div>

      <!-- 无课程数据（后端不可用 / 参数缺失） -->
      <div v-else-if="!orderInfo || orderInfo.courses.length === 0" class="py-40px text-center">
        <i class="pi pi-inbox text-40px text-ink-4" />
        <p class="mt-10px text-14px text-ink-3">暂无可结算的课程，请先选择要购买的课程</p>
        <div
          class="bt mx-auto mt-20px h-36px w-122px text-14px leading-36px"
          @click="router.push('/classSearch')"
        >
          去逛逛
        </div>
      </div>

      <template v-else>
        <!-- 桌面：表头 + 行 -->
        <div class="hidden md:block">
          <div class="fx-sb border border-solid border-surface-2 px-30px py-17px font-500">
            <div>课程名称</div>
            <div class="w-300px text-center">单价(元)</div>
          </div>
          <div
            v-for="item in orderInfo.courses"
            :key="item.id"
            class="fx-sb items-center border border-t-0 border-solid border-surface-2 px-30px py-16px font-500"
          >
            <div class="flex min-w-0 items-center">
              <img
                :src="item.coverUrl"
                alt=""
                class="mr-20px h-68px w-120px shrink-0 rounded-4px object-cover"
              />
              <span class="truncate">{{ courseName(item) }}</span>
            </div>
            <div class="w-300px shrink-0 text-center text-danger">
              ￥ {{ amountConversion(unitPrice(item)) }}
            </div>
          </div>
        </div>

        <!-- 移动端：卡片列表 -->
        <div class="flex flex-col gap-12px md:hidden">
          <div
            v-for="item in orderInfo.courses"
            :key="item.id"
            class="flex gap-12px rounded-8px border border-solid border-surface-2 p-12px"
          >
            <img
              :src="item.coverUrl"
              alt=""
              class="h-56px w-96px shrink-0 rounded-4px object-cover"
            />
            <div class="min-w-0 flex-1">
              <div class="line-clamp-2 text-14px leading-20px">{{ courseName(item) }}</div>
              <div class="mt-6px text-14px text-danger">
                ￥ {{ amountConversion(unitPrice(item)) }}
              </div>
            </div>
          </div>
        </div>

        <!-- 结算信息 -->
        <div
          class="mt-20px flex flex-col items-stretch gap-16px border border-solid border-surface-2 p-16px md:items-end md:p-30px"
        >
          <div class="flex flex-col gap-12px md:flex-row md:items-end">
            <div v-if="coupons.length > 0" class="flex items-center text-14px">
              <span class="shrink-0">优惠券：</span>
              <Select
                v-model="couponIds"
                :options="coupons"
                option-label="rule"
                option-value="ids"
                placeholder="请选择优惠券"
                class="w-full md:w-260px"
              />
            </div>
            <div v-else class="text-14px text-ink-3">优惠券： 暂无可用优惠券</div>

            <div class="text-14px leading-30px md:ml-65px md:w-195px">
              <div class="fx-sb">
                <span>订单总价：</span>
                <span>￥ {{ amountConversion(orderInfo.totalAmount) }}</span>
              </div>
              <div class="fx-sb">
                <span>优惠金额：</span>
                <span>￥ {{ amountConversion(discountAmount) }}</span>
              </div>
            </div>
          </div>

          <div class="text-18px md:text-20px">
            <span>实付金额：</span>
            <span class="text-danger"> ￥ {{ price }}</span>
          </div>

          <div
            class="bt bt-red h-50px w-full rounded-25px text-16px font-600 leading-50px md:w-144px"
            :class="{ 'bt-dis': submitting }"
            @click="orderHandle"
          >
            {{ submitting ? '提交中…' : '去结算' }}
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
