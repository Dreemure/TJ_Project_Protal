// types/myOrder.ts

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 订单状态：1 待支付，2 已支付，3 已关闭，4 已完成，5 已报名，6 退款
export type OrderStatus = 1 | 2 | 3 | 4 | 5 | 6

// 退款状态：1 待审批，2 取消退款，3 同意退款，4 拒绝退款，5 退款成功，6 退款失败
export type RefundStatus = 1 | 2 | 3 | 4 | 5 | 6

// 订单中的课程明细
export interface OrderDetail {
  id: number
  courseId: number
  courseName: string
  coverUrl: string
  price: number          // 单价，单位：分
  refundStatus?: RefundStatus
}

// 订单
export interface OrderItem {
  id: number
  createTime: string
  totalAmount: number    // 订单金额，单位：分
  realAmount: number     // 实付金额，单位：分
  status: OrderStatus
  details: OrderDetail[]
}

export interface OrderListResult {
  list: OrderItem[]
  total: number
}

// 分页与筛选参数
export interface OrderPageParams {
  status?: OrderStatus
  pageNo: number
  pageSize: number
}

// 顶部 tab
export interface TableBarItem {
  id: number
  name: string
}
