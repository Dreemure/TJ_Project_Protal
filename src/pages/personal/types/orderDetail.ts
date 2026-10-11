/**
 * 订单详情（`/personal/myOrderDetails`）的数据类型。
 *
 * 直接对齐后端 `OrderVO` / `OrderDetailVO` / `OrderProgressNodeVO` / `RefundApplyVO`：
 *   - 课程明细里的课程名是 `name`；金额是 `realAmount` / `totalAmount` / `discountAmount`（单位：分）；
 *   - 进度节点只有 `name` / `time`（没有 id，模板用下标做 key）；
 *   - 退款按**订单条目 id**（`orderDetailId` = `OrderDetailVO.id`）申请。
 */
import type { OrderDetailVO, OrderProgressNodeVO, OrderVO, RefundApplyVO } from '@/api/order'

/** 进度节点（= 后端 `OrderProgressNodeVO`） */
export type ProgressNode = OrderProgressNodeVO

/** 订单明细（= 后端 `OrderDetailVO`） */
export type OrderDetailItem = OrderDetailVO

/**
 * 订单详情视图模型。
 *
 * 接口本身只返回 `OrderVO`（优惠券文案在 `couponDesc`，多张券用 `/` 拼在一起），
 * `couponRule` 是页面按 `/` 拆出来的展示数组。
 */
export type OrderDetail = OrderVO & { couponRule: string[] }

/** 退款详情（= 后端 `RefundApplyVO`） */
export type RefundDetails = RefundApplyVO

/** 路由参数 */
export interface OrderDetailQuery {
  id: string
}
