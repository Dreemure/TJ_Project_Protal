/**
 * 支付页（`/pay/payment`）的数据类型。
 *
 * 金额字段统一用后端 `PlaceOrderResultVO` / `OrderVO` 的真实命名：
 * 状态接口给 `payAmount`，订单详情给 `realAmount` / `totalAmount`（没有 `payAmount`）。
 */
import type { Id } from '@/api/types'
import type { PayChannelVO } from '@/api/order'

/** 支付页展示用的订单信息（页面自己的视图模型，字段取自状态接口 + 订单详情） */
export interface OrderInfo {
  orderId: Id
  /** 应付 / 实付金额，单位：分 */
  payAmount: number
  /** 支付超时时间；只有状态接口（`PlaceOrderResultVO.payOutTime`）会给 */
  payOutTime: string
  /** 订单状态：1 待支付 2 已支付 3 已关闭 4 已完成 5 已报名 6 申请退款 */
  status: number
}

/**
 * 支付渠道。
 *
 * 就是后端 `PayChannelVO`：申请支付时回传的是 `channelCode`（不是 `id`），
 * `channelIcon` / `channelPriority` 可能缺失（fastjson2 不输出 null 字段）。
 */
export type PayMethod = PayChannelVO
