export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 优惠券
export interface CouponItem {
  id: number
  name: string
  discountType: number    // 1/3/4 满减，2/5 折扣
  discountValue: number   // 金额单位：分；折扣为 10 倍值
  rule: string            // 格式化后的规则文案
  specific: boolean       // 是否指定课程
  termDays: number        // 有效天数
  termEndTime: string     // 到期时间
  received: boolean       // 是否已领取
  available: boolean      // 是否可领取
  recieveStatus?: number  // 领取状态
}

// 领取优惠券参数
export interface GetCouponParams {
  id: number
}
