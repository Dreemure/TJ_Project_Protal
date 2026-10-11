/**
 * 优惠券页用到的页面级类型。
 *
 * 接口层（`@/api/class` 的 `CouponVO`）字段已经对齐后端，页面渲染前仍会用
 * `coupon.vue` 里的 `toCouponItem` 补上默认值并生成规则文案，
 * 这样模板与 `formatRule` 都能拿到明确类型。
 *
 * ⚠️ `id` 用 `Id`（`number | string`）：券 id 可能是雪花号（字符串），不要数值化。
 */
import type { Id } from '@/api/types'

/** 渲染用的优惠券 */
export interface CouponItem {
  id: Id
  name: string
  /** 折扣类型：1 每满减 / 2 折扣 / 3 无门槛 / 4 满减 / 5 折扣 */
  discountType: number
  /** 面额（单位：分）；折扣券为 10 倍值，如 85 表示 8.5 折 */
  discountValue: number
  /** 门槛金额（单位：分），用于生成规则文案 */
  thresholdAmount: number
  /** 最高优惠金额（单位：分），用于生成规则文案 */
  maxDiscountAmount: number
  /** 规则文案（后端不返回，由 formatRule 生成） */
  rule: string
  /** 是否限定课程 */
  specific: boolean
  /** 有效天数；为 0 时用 termEndTime */
  termDays: number
  /** 到期时间 */
  termEndTime: string
  /** 是否已领取 */
  received: boolean
  /** 是否还能领取 */
  available: boolean
}
