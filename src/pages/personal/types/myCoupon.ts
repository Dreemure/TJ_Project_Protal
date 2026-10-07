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
  termDays: number        // 有效天数，0 表示用 termEndTime
  termEndTime: string     // 到期时间
  received: boolean       // 是否已领取
  available: boolean      // 是否可领取
  status: number          // 1 未使用，2 已使用，3 已过期
}

export interface CouponListResult {
  list: CouponItem[]
  total: number
}

// 分页参数
export interface PageParams {
  status: number
  pageNo: number
  pageSize: number
}

// 兑换优惠券
export interface ExchangeCouponParams {
  code: string
}

// 顶部 tab
export interface TableBarItem {
  id: number
  name: string
}

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

export interface CouponItem {
  id: number
  name: string
  rule: string
  status: number
}

export interface CouponListResult {
  list: CouponItem[]
  total: number
}

export interface PageParams {
  status: number
  pageNo: number
  pageSize: number
}

export interface TableBarItem {
  id: number
  name: string
}
