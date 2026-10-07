// types/order.ts

export interface OrderCourse {
  id: number
  courseId: number
  name?: string
  courseName?: string
  coverUrl: string
  price: number        // 原价，单位：分
  nowPrice?: number    // 当前价，单位：分
}

export interface OrderDiscount {
  ids: string          // 前端拼接后的字符串，如 "1,2"
  rules: string[]      // 优惠规则原文
  rule: string         // 前端拼接后的展示文案
  discountAmount: number  // 优惠金额，单位：分
  disabled: boolean
}

export interface OrderInfo {
  orderId: number
  courses: OrderCourse[]
  discounts: OrderDiscount[]
  totalAmount: number  // 订单总价，单位：分
}

export interface ConfirmOrderParams {
  courseIds: string
}

export interface SetOrderParams {
  courseIds: number[]
  orderId: number
  couponIds?: string[]
}

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

export interface SetOrderResult {
  orderId: number
}

export interface OrderInfo {
  orderId: number
  courseIds: number[]
  payAmount: number      // 实付金额，单位：分
  payTime: string        // 支付时间
  status: number         // 订单状态，1=已支付
}

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}
