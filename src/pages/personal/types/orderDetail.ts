export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 退款状态：1 待审批，2 取消退款，3 同意退款，4 拒绝退款，5 退款成功，6 退款失败
export type RefundStatus = 1 | 2 | 3 | 4 | 5 | 6

// 进度节点
export interface ProgressNode {
  id: number
  name: string
  time: string          // 形如 "2025-01-01 10:00:00"
}

// 订单中的课程明细
export interface OrderDetailItem {
  id: number
  courseId: number
  name: string          // 课程名
  courseName?: string
  coverUrl: string
  price: number         // 课程价格，单位：分
  realPayAmount: number // 实付金额，单位：分
  canRefund: boolean    // 是否可申请退款
  refundStatus?: RefundStatus
}

// 订单详情
export interface OrderDetail {
  id: number
  message: string
  totalAmount: number       // 订单总价，单位：分
  discountAmount: number    // 优惠金额，单位：分
  realAmount: number        // 实付金额，单位：分
  couponDesc?: string       // 优惠券描述，用 / 分隔
  couponRule: string[]      // 前端拆分后的规则数组
  progressNodes: ProgressNode[]
  details: OrderDetailItem[]
}

// 路由参数
export interface OrderDetailQuery {
  id: string
}

// 申请退款参数
export interface RefundApplyParams {
  orderDetailId: number
  questionDesc: string
  refundReason: string
}

// 退款详情
export interface RefundDetails {
  id: number
  orderId: number
  payChannel?: string       // 支付方式
  refundOrderNo: string     // 退款流水号
  refundChannel: string     // 退款方式
  refundReason: string      // 申请原因
  orderTime: string         // 下单时间
  paySuccessTime: string    // 支付时间
  createTime: string        // 退款申请时间
  approveTime: string       // 退款审批时间
  remark: boolean | null    // 审批结果，true 同意，false 拒绝
  approvalOpinion?: string  // 审批意见
}
