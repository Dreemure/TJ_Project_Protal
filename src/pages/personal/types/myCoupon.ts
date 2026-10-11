/**
 * 我的优惠券（`/personal/myCoupon`）的数据类型。
 *
 * 券本身直接对齐后端 `CouponVO`（金额单位都是分；打折券的 `discountValue` 是 10 倍值）：
 * 后端不返回规则文案，`rule` 是页面用 `@/api/class` 的 `formatRule` 现算出来的展示字段。
 */
import type { CouponVO } from '@/api/class'

/** 我的优惠券条目：后端 `CouponVO` + 页面现算的 `rule` */
export type CouponItem = CouponVO & { rule: string }

/** 状态切换 + 分页参数（后端 `UserCouponQuery`：status 必填，分页是 pageNo / pageSize） */
export interface PageParams {
  /** 1 未使用，2 已使用，3 已过期 */
  status: number
  pageNo: number
  pageSize: number
}
