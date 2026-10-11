/**
 * 我的订单（`/personal/myOrder`）的数据类型。
 *
 * 直接对齐后端 `OrderPageVO` / `OrderDetailVO`：
 *   - 订单明细里的课程名是 `name`（不是 `courseName`），条目 id 是 `id`（退款时当 `orderDetailId` 用）；
 *   - 金额单位都是**分**：`realAmount`（实付）/ `totalAmount`（明细合计）；
 *   - 分页返回是 `PageDTO<OrderPageVO>`（`{ total, pages, list }`），入参是 `pageNo` / `pageSize`。
 */
import type { OrderDetailVO, OrderPageVO, OrderStatus } from '@/api/order'

export type { OrderStatus }

/** 订单明细（= 后端 `OrderDetailVO`） */
export type OrderDetail = OrderDetailVO

/** 订单列表项（= 后端 `OrderPageVO`，`details` 已包含课程明细） */
export type OrderItem = OrderPageVO

/** 订单列表查询参数（状态筛选 + 分页） */
export interface OrderPageParams {
  status?: OrderStatus
  pageNo: number
  pageSize: number
}

/** 顶部 tab */
export interface TableBarItem {
  id: number
  name: string
}
