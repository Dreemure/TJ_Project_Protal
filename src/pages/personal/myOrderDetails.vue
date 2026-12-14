<script setup lang="ts">
/**
 * 订单详情（迁移自 tj-protal/src/pages/personal/myOrderDetails.vue）。
 *
 * 结构：订单进度条（progressNodes）+ 课程信息表 + 金额汇总 + 「申请退款」「退款详情」两个弹窗。
 *
 * 迁移要点：
 *   1. `el-table` → PrimeVue `DataTable`（桌面）+ 卡片列表（md 以下）；`el-dialog` → `Dialog`；
 *      `el-select` / `el-input textarea` → `Select` / `Textarea`；
 *   2. 老项目在拿到详情后直接改了接口对象（`res.data.couponRule = ...`），这里构造新对象；
 *   3. 老项目模板用 `orderDetails && orderDetails.details` 当条件渲染（数据为空时会渲染出 `false`），
 *      这里统一用可选链 + 空状态；
 *   4. 进度条的「圆点 + 连线」是伪元素效果，UnoCSS 表达不了，用 scoped style 实现（老项目同款），
 *      md 以下节点改为固定宽度横向滚动。
 *
 * 请求处理：订单详情 / 退款详情的结果都用于渲染，交给 `useRequest`（退款详情按需 `manual`）；
 * 两个弹窗用 `useBoolean`，退款申请直接调用接口（校验在提交之前）。
 *
 * 字段按后端 VO 取：详情是 `OrderVO`（金额 `realAmount` / `totalAmount` / `discountAmount`，
 * 优惠文案 `couponDesc`），明细是 `OrderDetailVO`（课程名 `name`、条目 id 用于退款），
 * 进度节点是 `OrderProgressNodeVO`（只有 `name` / `time`），退款详情是 `RefundApplyVO`。
 */
import Dialog from 'primevue/dialog'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import { getOrderDetails, refundsApply, refundsDetails } from '@/api/order'
import { unwrapData } from '@/api/types'
import type { ApiResponse, Id } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'
import { amountConversion } from '@/utils/tool'
import { getToast } from '@/utils/primevue-feedback'

import BreadCrumb from './components/BreadCrumb.vue'
import CardsTitle from './components/CardsTitle.vue'
import { PERSONAL_SEO } from './seo'
import type { OrderDetail, OrderDetailItem, ProgressNode, RefundDetails } from './types/orderDetail'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myOrderDetails

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const route = useRoute()
const router = useRouter()

/** 接口返回的订单详情：`couponRule` 是前端按 `couponDesc` 拆出来的，接口本身不返回 */
type OrderRaw = Omit<OrderDetail, 'couponRule'>
/** 课程明细行：字段全部可选，缺字段时模板也要能渲染 */
type DetailRow = Partial<OrderDetailItem>

/**
 * 订单 id：query 里是字符串，而它本身就是订单 id：后端保留 `BrowserCompatible`，
 * 雪花号到前端仍是**字符串**，`Number()` 会截断成另一个订单号，所以原样保留。
 */
const orderId = computed<Id>(() => {
  const raw = route.query.id
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' ? value : ''
})

/** id 就绪才发请求：`Number()` 只用于「是不是正数」的判断，不拿结果当 id 用 */
const orderIdReady = computed<boolean>(() => {
  const numeric = Number(orderId.value)
  return Number.isFinite(numeric) && numeric > 0
})

/**
 * 先声明 `mutateOrderDetails` 再解构赋值：`onError` 里引用了同一次解构出来的 `mutate`，
 * 直接解构会让 options → onError → mutate → useRequest 返回类型形成循环推断，
 * tsgo 会把 data 推成 `{}`。前置声明（参数类型与实参 `null` 一致）即可打断循环。
 * `formatResult` 的入参显式标成 `ApiResponse<OrderRaw>`。
 */
let mutateOrderDetails: (data?: OrderDetail | null) => void = () => {}
const {
  data: orderDetails,
  loading,
  mutate: __mutateOrderDetails,
} = useRequest(() => getOrderDetails(orderId.value), {
  ready: orderIdReady,
  // 老项目是直接改接口对象；这里构造新对象，避免污染响应数据
  formatResult: (res: ApiResponse<OrderRaw>): OrderDetail | null => {
    const raw: OrderRaw | undefined = unwrapData(res)
    return raw ? { ...raw, couponRule: raw.couponDesc ? raw.couponDesc.split('/') : [] } : null
  },
  // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时置空，页面走空状态
  onError: () => mutateOrderDetails(null),
})
mutateOrderDetails = __mutateOrderDetails

const progressNodes = computed<ProgressNode[]>(() => orderDetails.value?.progressNodes ?? [])
const detailRows = computed<DetailRow[]>(() => orderDetails.value?.details ?? [])
const couponRule = computed<string[]>(() => orderDetails.value?.couponRule ?? [])

/** PrimeVue 插槽给的单元格数据是 any，统一收窄成行类型再取字段，避免 any 扩散 */
const row = (value: unknown): DetailRow => value as DetailRow

/** 课程名：后端 `OrderDetailVO` 里就是 `name` */
const courseNameOf = (value: DetailRow): string => value.name ?? ''

/** 进度节点的时间是老接口给的完整时间串，拆成「日期 / 时间」两行展示（老项目同款） */
const splitTime = (time?: string): string[] => (time ? time.split(' ') : [])

// ---------------- 申请退款 ----------------
/** 照抄老项目的退款原因选项 */
const refundsOptions = [
  '由于技术故障引发课程无法学习',
  '未使用优惠券',
  '个人原因（个人网络原因，计划有变，账号异常等）',
  '课程内容不感兴趣',
  '其他',
]

const [refundDialog, { setTrue: showRefundDialog, setFalse: hideRefundDialog }] = useBoolean(false)
const refundOrderDetail = ref<DetailRow | null>(null)
const refundReason = ref('')
const questionDesc = ref('')

// ---------------- 退款详情 ----------------
const [
  refundDetailsDialog,
  { setTrue: showRefundDetailsDialog, setFalse: hideRefundDetailsDialog },
] = useBoolean(false)

/** 退款详情：点击「退款详情」时才请求（manual） */
const { data: refundDetailsData, run: loadRefundDetails } = useRequest(
  (orderDetailId: Id) => refundsDetails(orderDetailId),
  {
    manual: true,
    formatResult: (res): RefundDetails | null => unwrapData(res) ?? null,
    // 与原实现一致：只有请求成功才弹窗（失败时拦截器已提示，不弹）
    onSuccess: () => showRefundDetailsDialog(),
    // 拦截器已统一提示，这里不再做任何兜底（与原 catch 一致）
    onError: () => {},
  },
)

const refundDetailsReq = (): void => {
  const orderDetailId = refundOrderDetail.value?.id
  if (orderDetailId === undefined) return

  loadRefundDetails(orderDetailId)
}

const openRefundDialog = (val: 'refund' | 'details', detail: DetailRow): void => {
  refundOrderDetail.value = detail
  if (val === 'details') refundDetailsReq()
  else showRefundDialog()
}

/** 提交退款申请 */
const refundApplyAction = async (): Promise<void> => {
  const orderDetailId = refundOrderDetail.value?.id
  if (orderDetailId === undefined) return

  try {
    // 退款按「订单条目 id」提交：`RefundFormDTO` 只认 orderDetailId / refundReason / questionDesc
    await refundsApply({
      orderDetailId,
      questionDesc: questionDesc.value,
      refundReason: refundReason.value,
    })

    hideRefundDialog()
    getToast()?.add({ severity: 'success', summary: '退款成功', life: 3000 })
    router.push('/personal/myOrder')
  } catch {
    // 拦截器已统一提示
  }
}

/** 先校验再提交 */
const refundApplyReq = (): void => {
  if (refundReason.value === '') {
    getToast()?.add({ severity: 'warn', summary: '请选择退款原因', life: 3000 })
    return
  }
  if (questionDesc.value === '') {
    getToast()?.add({ severity: 'warn', summary: '请输入退款问题描述', life: 3000 })
    return
  }

  void refundApplyAction()
}
</script>

<template>
  <div id="personal_MyOrderDetails">
    <div v-if="loading" class="mb-20px rounded-8px bg-white px-30px py-20px max-md:px-15px">
      <SkeletonList variant="detail" :count="2" />
    </div>

    <template v-else>
      <!-- 订单进度 -->
      <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
        <BreadCrumb title="我的订单" current="订单详情" />

        <div class="marg-bt-10 ft-14 text-ink">
          <span class="marg-rt-10 ft-20 ft-wt-600">订单详情</span>
          订单号：{{ orderDetails?.id ?? '--' }}
        </div>
        <div class="ft-20 ft-wt-600 text-ink-3 leading-60px max-md:leading-40px">
          {{ orderDetails?.message || '--' }}
        </div>

        <div v-if="progressNodes.length > 0" class="flex overflow-x-auto">
          <!-- 进度节点没有 id 字段（只有 name / time），用下标做 key -->
          <div v-for="(item, index) in progressNodes" :key="index" class="node-point">
            <div class="text-main">{{ item.name }}</div>
            <div class="node-dot" />
            <div class="ft-12 text-ink-3 leading-20px">
              <p v-for="(time, index) in splitTime(item.time)" :key="index">{{ time }}</p>
            </div>
          </div>
        </div>
        <div v-else class="ft-14 text-ink-3">暂无进度信息</div>
      </div>

      <!-- 课程信息 -->
      <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
        <CardsTitle class="marg-bt-20" title="课程信息" />

        <div v-if="detailRows.length === 0" class="py-40px"><Empty desc="暂无课程信息" /></div>

        <template v-else>
          <!-- 桌面：表格 -->
          <div class="border border-solid border-ink-5 max-md:hidden">
            <DataTable :value="detailRows" class="w-full">
              <Column header="课程名称">
                <template #body="{ data: cell }">
                  <div>{{ courseNameOf(row(cell)) }}</div>
                </template>
              </Column>
              <Column header="课程价格" style="width: 180px">
                <template #body="{ data: cell }">
                  <div>{{ amountConversion(row(cell).price) }}</div>
                </template>
              </Column>
              <Column header="实付金额" style="width: 180px">
                <template #body="{ data: cell }">
                  <div>{{ amountConversion(row(cell).realPayAmount) }}</div>
                </template>
              </Column>
              <Column header="操作" style="width: 120px">
                <template #body="{ data: cell }">
                  <div
                    v-if="row(cell).canRefund"
                    class="font-bt1"
                    @click="openRefundDialog('refund', row(cell))"
                  >
                    申请退款
                  </div>
                  <span v-else-if="!row(cell).refundStatus || row(cell).refundStatus === 3"
                    >--</span
                  >
                  <div v-else class="font-bt1" @click="openRefundDialog('details', row(cell))">
                    退款详情
                  </div>
                </template>
              </Column>
            </DataTable>
          </div>

          <!-- 窄屏：卡片列表 -->
          <div class="hidden max-md:block">
            <div
              v-for="(item, index) in detailRows"
              :key="item.id ?? index"
              class="border-b border-solid border-ink-5 py-12px last:border-b-0 ft-14"
            >
              <div class="ft-16 ft-wt-500">{{ courseNameOf(item) }}</div>
              <div class="ft-cl-des">课程价格：{{ amountConversion(item.price) }}</div>
              <div class="ft-cl-des">实付金额：{{ amountConversion(item.realPayAmount) }}</div>
              <div class="mt-8px">
                <span
                  v-if="item.canRefund"
                  class="font-bt1"
                  @click="openRefundDialog('refund', item)"
                >
                  申请退款
                </span>
                <span v-else-if="!item.refundStatus || item.refundStatus === 3" class="text-ink-3"
                  >--</span
                >
                <span v-else class="font-bt1" @click="openRefundDialog('details', item)"
                  >退款详情</span
                >
              </div>
            </div>
          </div>

          <!-- 金额汇总 -->
          <div
            class="flex flex-col items-end pd-tp-20 ft-14 leading-40px max-md:(items-stretch leading-32px)"
          >
            <div>
              <span class="text-ink-3">订单总价：</span>
              <span class="inline-block w-120px text-right">
                ￥ {{ amountConversion(orderDetails?.totalAmount) }}
              </span>
            </div>
            <div class="flex items-start">
              <span class="text-ink-3">优惠券：</span>
              <span v-if="couponRule.length > 0" class="flex w-200px flex-col max-md:w-auto">
                <span
                  v-for="(rule, index) in couponRule"
                  :key="index"
                  class="text-ellipsis-1 text-right ft-14 leading-20px max-md:text-left"
                >
                  {{ rule }}
                </span>
              </span>
              <span v-else class="inline-block w-120px text-right max-md:w-auto">无</span>
            </div>
            <div>
              <span class="text-ink-3">优惠金额：</span>
              <span class="inline-block w-120px text-right">
                ￥ {{ amountConversion(orderDetails?.discountAmount) }}
              </span>
            </div>
            <div>
              <span class="text-ink-3">实付金额：</span>
              <span class="inline-block w-120px text-right text-danger">
                ￥ {{ amountConversion(orderDetails?.realAmount) }}
              </span>
            </div>
          </div>
        </template>
      </div>
    </template>

    <!-- 申请退款 -->
    <Dialog
      :visible="refundDialog"
      header="申请退款"
      modal
      :style="{ width: '40%' }"
      @update:visible="hideRefundDialog"
    >
      <div class="ft-14">
        <div class="mb-20px flex items-center">
          <span class="inline-block w-100px leading-40px text-ink-3">退款原因：</span>
          <Select
            v-model="refundReason"
            :options="refundsOptions"
            placeholder="请选择退款原因"
            class="min-w-0 flex-1"
          />
        </div>
        <div class="flex items-start">
          <span class="inline-block w-100px leading-40px text-ink-3">问题描述：</span>
          <div class="min-w-0 flex-1">
            <Textarea
              v-model="questionDesc"
              rows="4"
              :maxlength="200"
              placeholder="请输入退款详细描述"
              class="w-full"
            />
            <div class="mt-4px text-right ft-12 text-ink-3">{{ questionDesc.length }}/200</div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end">
          <div class="marg-rt-20 w-80px" @click="hideRefundDialog">
            <span class="bt bt-grey">取消</span>
          </div>
          <div class="w-80px" @click="refundApplyReq"><span class="bt">提交</span></div>
        </div>
      </template>
    </Dialog>

    <!-- 退款详情 -->
    <Dialog
      :visible="refundDetailsDialog"
      header="退款详情"
      modal
      :style="{ width: '60%' }"
      @update:visible="hideRefundDetailsDialog"
    >
      <div
        class="grid grid-cols-2 border-l border-t border-solid border-ink-5 ft-14 max-md:grid-cols-1"
      >
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">退款ID</p>
          <p class="ft-cl-des">{{ refundDetailsData?.id ?? '--' }}</p>
        </div>
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">支付方式</p>
          <p class="ft-cl-des">{{ refundDetailsData?.payChannel || '--' }}</p>
        </div>
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">退款流水号</p>
          <!-- 后端 `RefundApplyVO#refundOrderNo`（Java Long，雪花号下发到前端是字符串，原样展示） -->
          <p class="ft-cl-des">{{ refundDetailsData?.refundOrderNo ?? '--' }}</p>
        </div>
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">退款方式</p>
          <p class="ft-cl-des">{{ refundDetailsData?.refundChannel || '--' }}</p>
        </div>
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">订单ID</p>
          <p class="ft-cl-des">{{ refundDetailsData?.orderId ?? '--' }}</p>
        </div>
        <div class="border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px">
          <p class="ft-wt-600">申请原因</p>
          <p class="ft-cl-des">{{ refundDetailsData?.refundReason || '--' }}</p>
        </div>

        <div
          class="col-span-2 border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px max-md:col-span-1"
        >
          <div class="ft-wt-600">操作时间</div>
          <div class="ft-cl-des flex flex-wrap">
            <span class="w-1/2 max-md:w-full"
              >下单时间：{{ refundDetailsData?.orderTime || '--' }}</span
            >
            <span class="w-1/2 max-md:w-full">
              支付时间：{{ refundDetailsData?.paySuccessTime || '--' }}
            </span>
            <span class="w-1/2 max-md:w-full">
              退款申请时间：{{ refundDetailsData?.createTime || '--' }}
            </span>
            <span class="w-1/2 max-md:w-full">
              退款审批时间：{{ refundDetailsData?.approveTime || '--' }}
            </span>
          </div>
        </div>

        <div
          class="col-span-2 border-b border-r border-solid border-ink-5 px-20px py-8px leading-35px max-md:col-span-1"
        >
          <p class="ft-wt-600">处理结果：</p>
          <p v-if="refundDetailsData?.remark" class="ft-cl-des">
            审批备注：{{ refundDetailsData.remark }}
          </p>
          <p class="ft-cl-des">审批意见：{{ refundDetailsData?.approveOpinion || '暂无！' }}</p>
        </div>
      </div>
    </Dialog>
  </div>
</template>

<style lang="scss" scoped>
/* 进度节点的圆点与横向连线是伪元素效果，UnoCSS 表达不了 */
.node-point {
  position: relative;
  width: 20%;
  text-align: center;

  &::after {
    position: absolute;
    top: 37px;
    left: 50%;
    display: inline-block;
    width: 100%;
    height: 1px;
    content: '';
    background-color: var(--color-main);
  }

  &:last-child::after {
    display: none;
  }
}

.node-dot {
  position: relative;
  z-index: 2;
  width: 11px;
  height: 11px;
  margin: 10px auto 15px;
  background: var(--color-white);
  border: 2px solid var(--color-main);
  border-radius: 11px;
}

/* 窄屏：节点固定宽度，进度条整体横向滚动，避免 5 个节点挤成一条 */
@media (max-width: 767px) {
  .node-point {
    flex: 0 0 130px;
    width: 130px;
  }
}
</style>
