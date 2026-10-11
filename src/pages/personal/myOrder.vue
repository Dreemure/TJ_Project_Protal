<script setup lang="ts">
/**
 * 我的订单（迁移自 tj-protal/src/pages/personal/myOrder.vue）。
 *
 * 结构：状态切换（全部 / 待支付 … 已退款）+ 订单列表（订单头 + 课程明细 + 金额 / 状态 / 操作）+ 分页。
 *
 * 迁移要点：
 *   1. `el-pagination` → PrimeVue `Paginator`（老接口 pageNo 从 1 起、Paginator 的 page 从 0 起）；
 *   2. `ElMessageBox.confirm` → `getConfirm()?.require({...})`，`ElMessage` → `getToast()`；
 *   3. 老项目 `orderListData` 初始是 undefined，模板直接 v-for，接口失败时整页空白 →
 *      改成空数组 + Empty 兜底；
 *   4. 切换状态 tab 时老项目没有把页码重置回 1（在第 3 页切 tab 会拉到空列表），这里补上。
 *
 * 请求处理：列表结果用于渲染，交给 `useRequest` 管理（切 tab / 翻页 / 改每页条数走
 * `refreshDeps`），取消订单 / 删除订单直接调用接口。
 *
 * 字段按后端 `OrderPageVO` 取：金额是 `realAmount`（实付）/ `totalAmount`（明细合计），
 * 课程明细在 `details[]` 里（课程名是 `name`）；状态取值 1~6 与后端一致。
 */
import Paginator from 'primevue/paginator'
import type { PageState } from 'primevue/paginator'
import { computed, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'

import { cancelOrder, delOrder, getOrderListes } from '@/api/order'
import { unwrapData } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import { amountConversion } from '@/utils/tool'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import OrderCards from './components/OrderCards.vue'
import TableSwitch from './components/TableSwitch.vue'
import { PERSONAL_SEO } from './seo'
import type { OrderDetail, OrderItem, OrderPageParams, OrderStatus } from './types/myOrder'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myOrder

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const router = useRouter()

/** 订单行：字段全部可选，后端不可用 / 字段缺失时模板也要能渲染 */
type OrderRow = Partial<OrderItem>

const tableBar = [
  { id: 0, name: '全部' },
  { id: 1, name: '待支付' },
  { id: 2, name: '已支付' },
  { id: 3, name: '已关闭' },
  { id: 4, name: '已完成' },
  { id: 5, name: '已报名' },
  { id: 6, name: '已退款' },
]

const params = reactive<OrderPageParams>({ status: undefined, pageNo: 1, pageSize: 10 })

const {
  data,
  loading,
  run: load,
  mutate,
} = useRequest(
  () =>
    getOrderListes({
      status: params.status,
      pageNo: params.pageNo,
      pageSize: params.pageSize,
    }),
  {
    // 分页返回是 `PageDTO<OrderPageVO>`，解包后直接用 `list` / `total`
    formatResult: unwrapData,
    // 切 tab / 翻页 / 改每页条数后自动重跑（changeTable 里已把页码重置回 1）
    refreshDeps: [() => params.status, () => params.pageNo, () => params.pageSize],
    // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时清空，页面走 Empty 空状态
    onError: () => mutate(undefined),
  },
)

const orderListData = computed<OrderRow[]>(() => data.value?.list ?? [])
const total = computed(() => Number(data.value?.total ?? 0))

const changeTable = (id: number): void => {
  params.status = id === 0 ? undefined : (id as OrderStatus)
  // 老项目没重置页码：在第 N 页切 tab 时新状态下往往没有第 N 页，会看到空列表
  params.pageNo = 1
}

const onPage = (event: PageState): void => {
  params.pageNo = event.page + 1
  params.pageSize = event.rows
}

/** 已支付 / 已完成 / 已报名 才给「评价课程」（老项目规则） */
const isOrderPay = (item: OrderRow): boolean =>
  item.status === 2 || item.status === 4 || item.status === 5

/** 订单状态文案；6 退款时再按明细里的退款状态区分「已退款 / 退款中」 */
const orderStatus = (item: OrderRow): string => {
  switch (item.status) {
    case 1:
      return '待支付'
    case 2:
      return '已支付'
    case 3:
      return '已关闭'
    case 4:
      return '已完成'
    case 5:
      return '已报名'
    case 6: {
      const refunded = (item.details ?? []).some(
        (detail: Partial<OrderDetail>) => detail.refundStatus === 5,
      )
      return refunded ? '已退款' : '退款中'
    }
    default:
      return '--'
  }
}

/** 老项目「评价课程」按钮没有绑定任何行为（占位），这里补一个说明性提示 */
const notImplemented = (): void => {
  getToast()?.add({ severity: 'info', summary: '评价功能暂未实现，敬请期待！', life: 3000 })
}

// ---------------- 取消订单 ----------------
const cancelOrderHandle = (item: OrderRow): void => {
  getConfirm()?.require({
    message: '是否确认取消该订单吗？',
    header: '取消订单',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '确认',
    rejectLabel: '取消',
    accept: () => cancelOrderAction(item),
    reject: () => {},
  })
}

/** 取消订单 */
const cancelOrderAction = async (item: OrderRow): Promise<void> => {
  if (item.id === undefined) return
  try {
    await cancelOrder(item.id)
    // 老项目行为：取消成功后只把本地这一行置为「已关闭」，不重新拉列表
    item.status = 3
  } catch {
    // 拦截器已统一提示
  }
}

// ---------------- 删除订单 ----------------
const delOrderHandle = (item: OrderRow): void => {
  getConfirm()?.require({
    message: '您确认删除该订单吗，点击确认将永久消失？',
    header: '确认删除',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '删除',
    rejectLabel: '取消',
    accept: () => delOrderAction(item),
    reject: () => {
      getToast()?.add({ severity: 'info', summary: '取消操作！', life: 3000 })
    },
  })
}

/** 删除订单；成功后重新拉列表并提示 */
const delOrderAction = async (item: OrderRow): Promise<void> => {
  if (item.id === undefined) return
  try {
    await delOrder(item.id)
    // run() 不抛错（失败时上面的 onError 已把列表清空），所以成功提示照常出现
    load()
    getToast()?.add({ severity: 'success', summary: '订单删除成功', life: 3000 })
  } catch {
    // 拦截器已统一提示
  }
}

const goOrderDetails = (item: OrderRow): void => {
  if (item.id === undefined) return
  router.push({ path: '/personal/myOrderDetails', query: { id: String(item.id) } })
}

const goPayment = (item: OrderRow): void => {
  if (item.id === undefined) return
  router.push({ path: '/pay/payment', query: { orderId: String(item.id) } })
}
</script>

<template>
  <div id="personal_MyOrder">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <CardsTitle class="marg-bt-20" title="我的订单" />
      <TableSwitch :data="tableBar" @change-table="changeTable" />

      <div v-if="loading" class="py-40px text-center ft-14 text-ink-3">数据加载中…</div>
      <div v-else-if="orderListData.length === 0" class="py-40px"><Empty desc="暂无订单" /></div>

      <template v-else>
        <div class="mt-37px max-md:mt-20px">
          <!-- 表头：窄屏隐藏，窄屏下每行自带字段名 -->
          <div
            class="hidden bg-surface-5 px-30px ft-14 ft-wt-600 leading-50px md:flex md:items-center"
          >
            <span class="flex-1 text-left">课程信息</span>
            <span class="w-100px text-center">订单金额</span>
            <span class="w-100px text-center">实付金额</span>
            <span class="w-100px text-center">交易状态</span>
            <span class="w-120px text-center">操作</span>
          </div>

          <div v-for="item in orderListData" :key="item.id" class="marg-bt-20">
            <!-- 订单头 -->
            <div
              class="flex items-center border border-b-0 border-solid border-ink-5 px-30px ft-14 leading-50px max-md:(flex-wrap gap-x-15px border-b px-15px leading-40px)"
            >
              <span class="mr-40px max-md:mr-0">{{ item.createTime || '--' }}</span>
              <span>订单号：{{ item.id ?? '--' }}</span>
            </div>

            <!-- 订单明细 -->
            <div
              class="flex items-center border border-solid border-ink-5 px-30px py-15px max-md:(flex-col items-stretch px-15px py-12px)"
            >
              <div class="min-w-0 flex-1">
                <OrderCards v-for="it in item.details ?? []" :key="it.id" :data="it" />
                <div v-if="(item.details ?? []).length === 0" class="ft-14 text-ink-3">
                  暂无课程信息
                </div>
              </div>

              <div
                class="w-100px text-center ft-14 max-md:(flex w-full items-center justify-between border-t border-solid border-ink-5 py-8px text-left)"
              >
                <span class="hidden text-ink-3 max-md:inline">订单金额：</span>
                <span>{{ amountConversion(item.totalAmount) }}</span>
              </div>
              <div
                class="w-100px text-center ft-14 max-md:(flex w-full items-center justify-between py-8px text-left)"
              >
                <span class="hidden text-ink-3 max-md:inline">实付金额：</span>
                <span class="text-danger">{{ amountConversion(item.realAmount) }}</span>
              </div>
              <div
                class="w-100px text-center ft-14 max-md:(flex w-full items-center justify-between py-8px text-left)"
              >
                <span class="hidden text-ink-3 max-md:inline">交易状态：</span>
                <span>{{ orderStatus(item) }}</span>
              </div>

              <div
                class="flex w-120px flex-col max-md:(w-full flex-row flex-wrap gap-10px pt-10px)"
              >
                <div v-if="isOrderPay(item)" class="mb-5px w-full max-md:(mb-0 w-auto)">
                  <span class="bt bt-round ft-14" @click="notImplemented">评价课程</span>
                </div>
                <div class="mb-5px w-full max-md:(mb-0 w-auto)">
                  <span class="bt bt-grey1 bt-round ft-14" @click="goOrderDetails(item)">
                    查看订单
                  </span>
                </div>
                <div v-if="item.status === 1" class="mb-5px w-full max-md:(mb-0 w-auto)">
                  <span class="bt bt-grey bt-round ft-14" @click="cancelOrderHandle(item)">
                    取消订单
                  </span>
                </div>
                <div v-if="item.status === 1" class="mb-5px w-full max-md:(mb-0 w-auto)">
                  <span class="bt bt-round ft-14" @click="goPayment(item)">去支付</span>
                </div>
                <div
                  v-if="item.status === 3 || item.status === 5"
                  class="mb-5px w-full max-md:(mb-0 w-auto)"
                >
                  <span class="bt bt-grey1 bt-round ft-14" @click="delOrderHandle(item)">
                    删除订单
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="total > 0" class="flex justify-center pd-tp-20">
          <Paginator
            :first="(params.pageNo - 1) * params.pageSize"
            :rows="params.pageSize"
            :total-records="total"
            :rows-per-page-options="[10, 20, 50]"
            current-page-report-template="共 {totalRecords} 条"
            template="CurrentPageReport RowsPerPageDropdown PrevPageLink PageLinks NextPageLink JumpToPageInput"
            @page="onPage"
          />
        </div>
      </template>
    </div>
  </div>
</template>
