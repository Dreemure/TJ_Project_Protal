<script setup lang="ts">
/**
 * 支付订单（迁移自 tj-protal/src/pages/pay/payment.vue）
 *
 * 与老项目的差异：
 *   1. `el-dialog` → PrimeVue `Dialog`（`:visible` + `@update:visible` + `header` 插槽；
 *      PrimeVue 5 没有 `before-close`，改用 `@hide` 关闭时停轮询）；
 *   2. 二维码用 `qrcode`（纯 JS、MIT）真正渲染：`getPayUrl` 返回的支付链接由 `QRCode.toDataURL`
 *      生成 PNG dataURL 交给 `<img>`（不自己画 canvas：弹窗内容是按需挂载的，dataURL 不依赖 DOM
 *      时序，也就不存在 canvas 上下文泄漏 / 重复绘制）；链接为空或生成失败时降级回原占位文案 +
 *      可复制链接，支付流程不中断，详见模板里「支付二维码」注释；
 *   3. 字段按后端真实 VO 取，不再做「猜字段名」的兼容：
 *      - 支付渠道是 `PayChannelVO`，申请支付回传的是 `channelCode`（**不是渠道 id**）；
 *      - `getPayUrl` 返回的是**一个字符串**（二维码内容 / 跳转 url），没有 `qrCodeUrl` 字段；
 *      - 支付状态是 `PlaceOrderResultVO`（`payAmount` / `payOutTime` / `status`）；
 *      - 订单详情是 `OrderVO`（只有 `realAmount` / `totalAmount`，没有 `payAmount`，也没有超时时间）；
 *   4. `route.query.orderId` 是字符串，而它就是订单 id（后端保留 `BrowserCompatible`，
 *      雪花 id 下发到前端仍是**字符串**），所以原样保留、不 `Number()`（会截断）；
 *      只用一个「像不像合法数字」的判断决定要不要发请求；
 *   5. 老项目 `setInterval` 在组件卸载时不会清（离开页面后仍在轮询），这里统一交给
 *      `useInterval`：关闭弹窗时把 delay 置空即停表，组件卸载时 hook 自己清理；
 *   6. 补 loading、无支付渠道、订单信息缺失的兜底，后端不可用时不白屏；
 *   7. 三个「取数据来渲染 / 判断」的请求（支付渠道 / 支付状态轮询 / 订单详情）交给
 *      `useRequest` + `formatResult: unwrapData`；申请支付链接是动作类请求（拿到链接就
 *      开弹窗 + 起轮询），直接调用接口即可。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import QRCode from 'qrcode'
import type { QRCodeToDataURLOptions } from 'qrcode'

import { useBoolean, useInterval, useRequest } from 'vue-hooks-plus'

import Dialog from 'primevue/dialog'
import Skeleton from 'primevue/skeleton'

import { getOrderDetails, getPayMethod, getPayState, getPayUrl } from '@/api/order'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import iconSuccess from '@/assets/icon_success.png'
import { usePageSeo } from '@/composables/usePageSeo'
import Countdown from '@/pages/pay/components/Countdown.vue'
import type { OrderInfo, PayMethod } from '@/pages/pay/types/payment'
import { getToast } from '@/utils/primevue-feedback'
import { amountConversion } from '@/utils/tool'

const route = useRoute()
const router = useRouter()

/** 轮询间隔（毫秒）：老项目为 5000 */
const PAY_STATE_INTERVAL = 5000

// ===== 状态 =====
/** 当前选中的支付渠道 */
const payMethod = ref<PayMethod | null>(null)
/**
 * 支付链接（沿用老项目的变量名）。
 *
 * 它就是 `getPayUrl` 返回的**字符串本身**（后端 `String applyPayOrder(...)`）：内容是二维码
 * 要承载的那个支付串，**不是**二维码图片地址；二维码图片见下面的 `qrCodeImage`。
 */
const qrCodeUrl = ref('')

/**
 * 支付链接渲染出的二维码图片（PNG dataURL）。
 *
 * 为空表示「还没生成 / 生成失败 / 链接为空」，模板按降级方案渲染占位区。
 */
const qrCodeImage = ref('')

/**
 * 二维码生成参数。
 *
 * - `errorCorrectionLevel: 'M'`：支付码的常规档位（约 15% 容错），兼顾码点密度与识别率；
 * - `margin: 2`：四周留 2 个码点的白边（quiet zone，扫码器靠它定位）；
 * - `width: 320`：输出位图边长，比展示尺寸（200 / 240）大一档，高分屏不糊。
 */
const QR_CODE_OPTIONS: QRCodeToDataURLOptions = {
  errorCorrectionLevel: 'M',
  margin: 2,
  width: 320,
}

/**
 * 二维码生成任务号。
 *
 * 生成是异步的，而链接会因为「连点几个支付渠道」而变化：每次生成先抢一个号，
 * `await` 回来后号对不上就丢弃，保证旧链接的码不覆盖新链接的码、也不重复绘制。
 * 组件卸载时同样把号推进一格，让在途任务作废。
 */
let qrCodeTaskId = 0

/**
 * 把支付链接渲染成二维码 dataURL。
 *
 * 链接为空、内容超长或 qrcode 内部抛错时，`qrCodeImage` 保持为空字符串，
 * 模板回落到原来的占位区（渠道名 + 应付金额 + 「请使用 App 扫码支付」）+ 可复制链接，
 * 不会白屏，支付流程也不因为画不出码而中断。
 */
const renderQrCode = async (link: string): Promise<void> => {
  const taskId = ++qrCodeTaskId
  // 先清掉上一个渠道的码：链接已经变了，继续显示旧码会把人扫到另一笔订单上
  qrCodeImage.value = ''

  if (!link) return

  try {
    const dataUrl = await QRCode.toDataURL(link, QR_CODE_OPTIONS)
    // 生成期间链接又变了 / 组件已卸载：这次结果直接丢弃
    if (taskId !== qrCodeTaskId) return
    qrCodeImage.value = dataUrl
  } catch {
    // 降级：不写图（上面已清空），模板走占位区 + 可复制链接
  }
}

/** 订单信息：应付金额、支付超时时间 */
const orderInfo = ref<OrderInfo | null>(null)

/**
 * 二维码弹窗。
 *
 * `useBoolean` 返回的是 `Readonly<Ref<boolean>>`，不能用于 `v-model`，
 * 所以弹窗改成 `:visible` + `@update:visible`（行为与 v-model 完全一致）。
 */
const [dialogVisible, { set: setDialogVisible, setTrue: openDialog }] = useBoolean(false)
/** 订单信息是否已就绪（首次拿到的待支付状态才算数） */
const [orderInfoReady, { setTrue: markOrderInfoReady }] = useBoolean(false)

/**
 * 支付状态轮询间隔。
 *
 * 老项目用 `setInterval` 手动起停：这里把 delay 置成 `undefined` 就是停表
 * （关闭弹窗 / 支付成功 / 倒计时结束都会停），组件卸载由 hook 自动清理。
 */
const payStateDelay = ref<number | undefined>(undefined)

// ===== 计算属性 =====
/**
 * 当前订单 id（query 契约：`?orderId=<订单id>`）。
 *
 * 路由 query 一定是字符串，而它本身就是订单 id：后端保留了 `BrowserCompatible`，
 * 雪花 id 到前端仍是字符串，`Number()` 会把它截断成另一个订单号，所以**原样保留字符串**。
 * 取不到时是空串，与老代码「转不出数字给 0」的语义等价（都表示未就绪）。
 */
const orderId = computed<Id>(() => {
  const raw = route.query.orderId
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' ? value : ''
})

/**
 * 订单 id 是否就绪：未就绪时一个请求都不发（等价老项目 onMounted 里的提前 return）。
 * 这里只用 `Number()` 做「是不是正数」的判断，不拿结果当 id 用，所以不会截断。
 */
const orderIdReady = computed<boolean>(() => {
  const numeric = Number(orderId.value)
  return Number.isFinite(numeric) && numeric > 0
})

/** 应付金额（元） */
const payAmountText = computed<string>(() => amountConversion(orderInfo.value?.payAmount ?? 0))

// ===== 工具 =====
/** 清掉轮询定时器（等价老项目的 stopPolling） */
const stopPolling = (): void => {
  payStateDelay.value = undefined
}

// ===== 数据请求 =====
/**
 * 支付渠道列表：原来在 onMounted 里无条件调用 → 默认自动执行；
 * 订单 id 没就绪就不发请求（`ready`），失败时 data 停在 undefined，
 * 页面走「暂未获取到支付方式」兜底（等价老项目的 `payMethodList = []`）。
 */
const { data: payMethodData, loading } = useRequest(() => getPayMethod(), {
  ready: orderIdReady,
  formatResult: unwrapData,
})
const payMethodList = computed<PayMethod[]>(() => payMethodData.value ?? [])

/**
 * 获取支付信息，包含支付状态和支付超时时间。
 * payStatus / status：1 待支付，2 已支付，5 已报名（后端 `PlaceOrderResultVO#status`）。
 */
const { run: queryPayState } = useRequest(() => getPayState({ orderId: orderId.value }), {
  manual: true,
  // 没有订单号就不查询（等价老项目函数开头的 `if (!orderId.value) return`）
  ready: orderIdReady,
  // 写成箭头函数而不是直接传 unwrapData：下面的 onSuccess 要按解包结果推导 state 的类型，
  // 直接传泛型函数会让 TS 推不出 TFormat（退化成 {}）
  formatResult: (res) => unwrapData(res),
  onSuccess: (state) => {
    if (!state) return

    const status = state.status ?? 0
    if (status === 2 || status === 5) {
      // 已支付 / 已报名：停轮询并跳支付成功页
      stopPolling()
      router.push({
        path: '/pay/success',
        query: { order: String(state.orderId ?? orderId.value) },
      })
      return
    }

    if (status === 1 && !orderInfoReady.value) {
      markOrderInfoReady()
      orderInfo.value = {
        orderId: state.orderId ?? orderId.value,
        payAmount: state.payAmount ?? 0,
        payOutTime: state.payOutTime ?? '',
        status,
      }
    }
  },
  onError: () => {
    // 拦截器已统一 toast；轮询失败时保持当前页面，等待下一次
  },
})

/**
 * 订单详情兜底：状态接口通常不返回金额，用详情接口补上。
 * `OrderVO` 没有 `payAmount`，实付取 `realAmount`（退而取明细合计 `totalAmount`）；
 * 后端不可用时保持 null，页面显示 0.00 而不是崩溃。
 */
const { run: queryOrderDetail } = useRequest(() => getOrderDetails(orderId.value), {
  manual: true,
  ready: orderIdReady,
  // 同上：onSuccess 需要按解包结果推导 detail 的类型
  formatResult: (res) => unwrapData(res),
  onSuccess: (detail) => {
    if (!detail) return

    orderInfo.value = {
      orderId: detail.id ?? orderId.value,
      payAmount: detail.realAmount ?? detail.totalAmount ?? 0,
      // 订单详情里没有支付超时时间，保留状态接口已拿到的值，避免把倒计时清空
      payOutTime: orderInfo.value?.payOutTime ?? '',
      status: detail.status,
    }
  },
  onError: () => {
    // 详情接口失败不影响支付流程（状态接口会继续兜底）
  },
})

// 支付状态轮询：delay 为 undefined 时 useInterval 不起定时器
useInterval(() => {
  queryPayState()
}, payStateDelay)

// 缺少订单号时老项目只提示不发请求，这里保持一致（请求侧由 ready 兜住）
onMounted(() => {
  if (!orderIdReady.value) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '缺少订单信息，请重新下单',
      life: 3000,
    })
    return
  }
  queryOrderDetail()
  queryPayState()
})

/**
 * 组件卸载：作废在途的二维码生成任务，并释放已生成的 dataURL。
 * 卸载后旧任务即使返回也不会再写 `qrCodeImage`，不会对着已销毁的组件重复绘制。
 */
onBeforeUnmount(() => {
  qrCodeTaskId += 1
  qrCodeImage.value = ''
})

// ===== 交互 =====
/**
 * 选择支付渠道：拉取支付链接并打开二维码弹窗。
 * 申请支付链接是动作类请求（入参只认 `orderId` + `payChannelCode`），直接调用接口即可；
 * 不套 `useLockFn`：它是「整组件一把锁」，会把「我已完成支付」等别处的点击一起丢掉。
 */
const payMethodCheck = async (item: PayMethod): Promise<void> => {
  payMethod.value = item
  try {
    const res = await getPayUrl({
      orderId: orderId.value,
      // 后端要的是渠道编码（channelCode），不是渠道 id
      payChannelCode: item.channelCode,
    })
    // 返回值就是一个字符串（二维码内容 / 跳转 url），直接当二维码内容用
    qrCodeUrl.value = unwrapData(res) ?? ''
    openDialog()

    // 链接变了就重画二维码；生成期间模板先显示占位区（生成失败会一直停在占位区）
    void renderQrCode(qrCodeUrl.value)

    // 打开弹窗后开始轮询支付状态（等价老项目的先停表再起表）
    stopPolling()
    payStateDelay.value = PAY_STATE_INTERVAL
  } catch {
    // 拦截器已统一 toast
  }
}

/** 关闭弹窗：停掉轮询（等价于老项目的 before-close） */
const handleClose = (): void => {
  stopPolling()
}

/** 「我已完成支付」：立即查询一次支付状态 */
const checkPayState = (): void => {
  queryPayState()
}

/** 倒计时结束：订单超时，回首页（与老项目一致） */
const timeOver = (): void => {
  stopPolling()
  router.push('/main')
}

// ===== SEO =====
// 支付页属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: '支付订单',
  description:
    '天机学堂订单支付页面，支持微信支付、支付宝等主流支付方式，安全完成Java、前端、Python等IT课程购买。',
  // canonical 指向支付页真实路由（旧值 /payment 并非本页地址）
  canonicalPath: '/pay/payment',
  indexing: 'protected',
})
</script>

<template>
  <div class="container mt-20px">
    <div class="mb-40px rounded-8px bg-white px-16px py-20px md:p-30px">
      <div class="mb-20px text-18px font-600 md:mb-28px md:text-20px">支付订单</div>

      <!-- 订单提交成功 + 倒计时 -->
      <div
        class="flex flex-col gap-16px border border-solid border-surface-2 p-16px md:flex-row md:items-center md:justify-between md:p-50px"
      >
        <div class="flex items-center">
          <img :src="iconSuccess" alt="" class="mr-20px h-48px w-48px md:h-72px md:w-72px" />
          <div>
            <p class="text-16px font-600 leading-30px md:text-24px md:leading-44px">
              订单提交成功！请尽快完成支付。
            </p>
            <p class="flex flex-wrap items-center text-14px">
              支付还剩
              <span class="mx-4px text-danger">
                <Countdown :end-time="orderInfo?.payOutTime ?? ''" @time-over="timeOver" />
              </span>
              , 超时后将取消订单
            </p>
          </div>
        </div>

        <div class="shrink-0 text-14px md:text-16px">
          <span>应付金额：</span>
          <span class="text-danger">¥ {{ payAmountText }}</span>
        </div>
      </div>

      <!-- 支付方式 -->
      <div>
        <div class="my-20px text-14px font-600 md:my-40px md:mb-30px">选择一下支付方式付款</div>

        <!-- 加载中 -->
        <div v-if="loading" class="flex flex-wrap gap-16px">
          <Skeleton v-for="index in 2" :key="index" width="200px" height="70px" />
        </div>

        <!-- 渠道列表 -->
        <div v-else-if="payMethodList.length > 0" class="flex flex-wrap gap-16px">
          <div
            v-for="item in payMethodList"
            :key="item.id"
            class="flex w-full cursor-pointer items-center justify-center rounded-4px border border-solid border-surface-2 px-20px py-16px text-16px font-600 transition-colors md:h-70px md:w-200px md:py-0 md:text-18px"
            :class="sameId(payMethod?.id, item.id) ? 'border-main!' : 'hover:border-main'"
            @click="payMethodCheck(item)"
          >
            <img
              v-if="item.channelIcon"
              :src="item.channelIcon"
              alt=""
              class="mr-15px h-32px w-32px object-contain md:h-44px md:w-44px"
            />
            <i v-else class="pi pi-credit-card mr-15px text-24px text-main" />
            {{ item.name }}
          </div>
        </div>

        <!-- 无支付渠道（后端不可用） -->
        <div v-else class="py-20px text-center text-14px text-ink-3">
          <i class="pi pi-exclamation-circle mr-6px" />
          暂未获取到支付方式，请稍后重试或前往「我的订单」继续支付
        </div>
      </div>
    </div>

    <!-- 支付弹窗（原二维码弹窗） -->
    <Dialog
      :visible="dialogVisible"
      modal
      :header="`${payMethod?.name ?? ''}支付`"
      class="w-440px!"
      @update:visible="setDialogVisible"
      @hide="handleClose"
    >
      <div class="flex flex-col items-center px-10px py-10px text-center md:px-40px">
        <!--
          支付二维码：
          `getPayUrl` 返回的支付链接 → `QRCode.toDataURL` → `<img>`（PNG dataURL）。
          图片按容器宽高自适应（`object-contain`，不会超出容器），窄屏容器 200px、md 起 240px。
          链接为空或生成失败时 `qrCodeImage` 为空，降级为占位区：
          展示支付渠道、应付金额与「请使用 App 扫码支付」引导文案，下面的支付链接仍可复制，
          配合「我已完成支付」按钮手动查询，支付流程不中断。
        -->
        <div
          v-if="qrCodeImage"
          class="flex h-200px w-200px items-center justify-center rounded-8px border border-solid border-surface-2 bg-white p-8px md:h-240px md:w-240px"
        >
          <img :src="qrCodeImage" alt="支付二维码" class="h-full w-full object-contain" />
        </div>

        <!-- 降级占位区：链接为空 / 二维码生成失败时展示原来的文案 -->
        <div
          v-else
          class="flex h-200px w-200px flex-col items-center justify-center rounded-8px border-2 border-dashed border-surface-4 bg-surface-5 p-12px md:h-240px md:w-240px"
        >
          <i class="pi pi-qrcode text-48px text-ink-4" />
          <p class="mt-10px text-14px font-600 text-ink-2">请使用 App 扫码支付</p>
          <p v-if="payMethod" class="mt-4px text-12px text-ink-3">支付渠道：{{ payMethod.name }}</p>
          <p class="mt-4px text-14px text-danger">¥ {{ payAmountText }}</p>
        </div>

        <!-- 支付链接已返回时给出可复制的兜底入口（二维码生成失败时靠它完成支付） -->
        <p v-if="qrCodeUrl" class="mt-10px w-full truncate text-12px text-ink-4" :title="qrCodeUrl">
          {{ qrCodeUrl }}
        </p>

        <p class="mt-16px text-14px leading-26px text-ink-2">
          请使用 <em class="not-italic text-danger">{{ payMethod?.name ?? 'App' }}</em> 扫一扫
          <br />
          二维码完成支付
        </p>

        <div
          class="bt mx-auto mt-20px h-40px w-180px rounded-25px text-14px leading-40px"
          @click="checkPayState"
        >
          我已完成支付
        </div>
      </div>
    </Dialog>
  </div>
</template>
