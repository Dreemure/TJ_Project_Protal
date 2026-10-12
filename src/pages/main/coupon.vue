<script setup lang="ts">
/**
 * 首页 - 优惠券领取（迁移自 tj-protal/src/pages/main/coupon.vue）
 *
 * 与老项目一致：面包屑 + 两列券卡（面额区 / 信息区 / 操作区），
 * 操作区三种状态——已领取→去使用、可领取→立即领取、已领完→置灰按钮。
 * 老项目没走公共的 CouponCards：那张卡片只有「去使用」一种按钮，这里保留页面自己的卡片。
 */
import dayjs from 'dayjs'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'

import { formatRule, getCollectableCoupon, getCoupon } from '@/api/class'
import type { CouponVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import couponBg from '@/assets/bg_yhq1.png'
import Breadcrumb from '@/components/Breadcrumb.vue'
import Empty from '@/components/Empty.vue'
import { usePageSeo } from '@/composables/usePageSeo'
import { useI18n } from '@/locales'
import type { CouponItem } from '@/pages/main/types/coupon'
import { getToast } from '@/utils/primevue-feedback'

const router = useRouter()

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

/** 面额区背景是设计稿切图（左边缘做了缺口造型），卡片左边框要去掉，否则会多出一条直线 */
const bgStyle = { backgroundImage: `url(${couponBg})` }

/** 折扣券：2 / 5 展示「X 折」，其余（1 每满减 / 3 无门槛 / 4 满减）展示「￥ 面额」 */
const isDiscountCoupon = (item: CouponItem): boolean =>
  item.discountType === 2 || item.discountType === 5

/** 面额（分 → 元），老项目直接整除不做补零，保持一致 */
const amountOf = (item: CouponItem): number => item.discountValue / 100

/** 折扣值（10 倍值 → 折），如 85 → 8.5 */
const rateOf = (item: CouponItem): number => item.discountValue / 10

/**
 * 有效日期：优先固定天数，其次到期时间。
 * 老项目这里不判空直接 `moment(undefined).format()`，会渲染出 Invalid Date，
 * 后端不可用或字段缺失时给一个安全文案兜底。
 */
const termText = (item: CouponItem): string => {
  if (item.termDays) return t('main.termDays', { count: item.termDays })

  const end = dayjs(item.termEndTime)
  if (item.termEndTime && end.isValid()) {
    // 老项目用的是 12 小时制 hh，这里改成 24 小时制 HH，避免「下午 3 点显示 03」
    return end.format('YYYY-MM-DD HH:mm:ss')
  }

  return t('main.longTermValid')
}

/** 接口返回的 CouponVO 字段已经够用，这里只把缺省值补齐成模板要的 CouponItem */
const toCouponItem = (raw: CouponVO): CouponItem => ({
  id: raw.id,
  name: raw.name ?? '',
  discountType: raw.discountType,
  discountValue: raw.discountValue,
  thresholdAmount: raw.thresholdAmount,
  maxDiscountAmount: raw.maxDiscountAmount,
  // 后端不返回规则文案，沿用老项目做法：由 formatRule 按面额拼出来
  rule: formatRule(raw),
  specific: Boolean(raw.specific),
  termDays: raw.termDays ?? 0,
  termEndTime: raw.termEndTime ?? '',
  received: Boolean(raw.received),
  available: Boolean(raw.available),
})

/**
 * 获取可领优惠券（超值优惠券）。
 *
 * 首屏自动执行（原来在 onMounted 里调用）；接口**不接收任何参数**（后端按当前登录用户
 * 算好 available / received），返回的就是 CouponVO 列表。
 */
const couponRequest = useRequest(() => getCollectableCoupon(), {
  formatResult: (res) => (unwrapData(res) ?? []).map(toCouponItem),
  onError: () => {
    // 错误提示由拦截器统一负责，这里只保证不白屏
    couponRequest.mutate(undefined)
  },
})
const { loading } = couponRequest
/** 优惠券列表；data 首屏是 undefined，沿用空数组兜底 */
const couponData = computed<CouponItem[]>(() => couponRequest.data.value ?? [])

/**
 * 优惠券结构化数据：一张券对应一个 Offer。
 *
 * - 折扣券（discountType 2/5）用 discount 表达折扣率，如 8.5 折 → 0.85
 * - 满减券用 price + priceCurrency 表达满减金额
 * - 有固定有效天数时不用到期时间，否则给出 validThrough
 */
function couponItemListJsonLd() {
  const items = couponData.value.slice(0, 20)

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '天机学堂优惠券',
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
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
              validThrough: dayjs(item.termEndTime).format('YYYY-MM-DDTHH:mm:ss'),
            }),
        availability:
          item.received || !item.available
            ? 'https://schema.org/SoldOut'
            : 'https://schema.org/InStock',
      },
    })),
  }
}

// 优惠券页是时效性内容：允许收录，canonical 指向自己的真实路由 /main/coupon。
// 结构化数据依赖接口数据，用 getter 让它在数据到达后自动更新。
usePageSeo({
  title: '优惠券领取',
  description:
    '领取天机学堂课程优惠券，覆盖Java、前端、Python、大数据、人工智能等热门IT课程，黑马程序员名师授课，实战驱动，助力高薪就业。',
  canonicalPath: '/main/coupon',
  indexing: 'index',
  jsonLd: () => [couponItemListJsonLd()],
})

/**
 * 领取优惠券：动作请求，结果只用来弹提示并刷新列表，直接调接口。
 * 老项目本来就没有提交锁，这里也不引入（整组件一把锁会让 A 券在途时
 * B 券的「立即领取」点击被丢掉，属于行为变化）。
 */
const receiveCoupon = async (item: CouponItem): Promise<void> => {
  try {
    const res = await getCoupon({ id: item.id })
    // 失败文案由拦截器统一提示
    if (res?.code !== 200) return
    getToast()?.add({
      severity: 'success',
      summary: t('common.tip'),
      detail: t('main.couponReceived'),
      life: 3000,
    })
    // 老项目是 await getCollectableCouponData()：等列表刷完，按钮状态跟着更新
    await couponRequest.refreshAsync()
  } catch {
    // 拦截器已统一提示
  }
}

/** 去使用：老项目跳 /search/index，本项目搜索页是 /classSearch */
const goSearch = (): void => {
  router.push('/classSearch')
}
</script>

<template>
  <div>
    <div class="container">
      <Breadcrumb :data="t('main.coupon')" />
    </div>

    <!-- 白底面板：容器自带左右安全边距，这里再套一层内边距（老项目是 50px 50px 20px） -->
    <div class="container">
      <div class="bg-white p-50px pb-20px max-md:(p-12px pb-4px)">
        <!-- 加载中 -->
        <div v-if="loading" class="flex flex-wrap justify-between">
          <div
            v-for="n in 2"
            :key="n"
            class="mb-30px h-150px w-full animate-pulse rounded-8px bg-surface-2 md:w-[calc(50%-20px)]"
          />
        </div>

        <Empty v-else-if="couponData.length === 0" :desc="t('main.emptyCoupon')" />

        <div v-else class="flex flex-wrap justify-between">
          <div
            v-for="item in couponData"
            :key="item.id"
            class="mb-30px flex w-full rounded-8px border-y border-r border-solid border-ink-5 bg-white max-md:flex-col md:w-[calc(50%-20px)]"
          >
            <!-- 面额区 -->
            <div
              class="fx-cl-ct h-150px w-167px shrink-0 bg-cover bg-center bg-no-repeat ft-14 ft-wt-400 ft-cl-wt max-md:(h-100px w-full rounded-t-8px)"
              :style="bgStyle"
            >
              <div v-if="isDiscountCoupon(item)">
                <em class="not-italic text-24px ft-wt-600 md:text-42px">{{ rateOf(item) }}</em>
                {{ t('main.discountUnit') }}
              </div>
              <div v-else>
                ￥
                <em class="not-italic text-24px ft-wt-600 md:text-42px">{{ amountOf(item) }}</em>
              </div>
              <div class="px-15px text-center text-12px leading-16px">{{ item.rule }}</div>
            </div>

            <!-- 券信息 -->
            <div
              class="flex flex-1 flex-col justify-center pl-30px pr-10px text-left ft-14 leading-28px max-md:(py-10px pl-15px)"
            >
              <div class="marg-bt-15 text-16px ft-wt-500 md:text-20px">{{ item.name }}</div>
              <div>
                <em class="not-italic ft-cl-des">{{ t('main.applicablePlatform') }}</em>
                {{ item.specific ? t('main.specifiedCourse') : t('main.allCourses') }}
              </div>
              <div>
                <em class="not-italic ft-cl-des">{{ t('main.validDate') }}</em>
                {{ termText(item) }}
              </div>
            </div>

            <!-- 操作区：已领 / 可领 / 已领完 -->
            <div class="fx-ct shrink-0 p-20px max-md:(w-full p-10px)">
              <span
                v-if="item.received"
                class="bt h-40px w-104px! rounded-20px! leading-40px!"
                @click="goSearch"
              >
                {{ t('main.useNow') }}
              </span>
              <span
                v-else-if="item.available"
                class="bt h-40px w-104px! rounded-20px! leading-40px!"
                @click="receiveCoupon(item)"
              >
                {{ t('main.receiveNow') }}
              </span>
              <span v-else class="bt bt-grey h-40px w-104px! rounded-20px! leading-40px!">
                {{ t('main.soldOut') }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
