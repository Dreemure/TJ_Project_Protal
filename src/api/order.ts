/** 订单相关接口 **/
import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import { TRADE_API_PREFIX } from './prefix';

// ============================================================
//  通用类型
// ============================================================

/** 通用 ID 参数 */
export type Id = number | string;

/** 通用分页参数 */
export interface PageParams {
  page?: number;
  pageSize?: number;
  [key: string]: unknown;
}

// ============================================================
//  订单相关
// ============================================================

/** 订单状态：按后端定义补充 */
export type OrderStatus =
  | 0  // 待支付
  | 1  // 已支付
  | 2  // 已取消
  | 3  // 已完成
  | 4; // 已退款等

/** 订单 */
export interface Order {
  id: number;
  orderNo: string;
  /** 订单金额（单位：分） */
  amount: number;
  /** 实付金额（单位：分） */
  payAmount?: number;
  status: OrderStatus;
  /** 订单中的课程 */
  courses?: OrderCourse[];
  createdAt?: string;
  payTime?: string;
  [key: string]: unknown;
}

/** 订单中的课程项 */
export interface OrderCourse {
  courseId: number;
  courseName: string;
  cover?: string;
  price?: number;
  [key: string]: unknown;
}

/** 订单列表查询参数 */
export interface OrderListParams extends PageParams {
  status?: OrderStatus;
  /** 关键字：订单号 / 课程名 */
  keyword?: string;
  [key: string]: unknown;
}

/** 结算页查询参数 */
export interface ConfirmOrderInfoParams {
  /** 要下单的课程 id 列表 */
  courseIds: Array<Id>;
  [key: string]: unknown;
}

/** 结算页返回信息 */
export interface ConfirmOrderInfo {
  /** 订单 id（预下单生成） */
  orderId: number;
  /** 可用优惠券列表 */
  coupons?: CouponBrief[];
  /** 订单金额（单位：分） */
  amount: number;
  [key: string]: unknown;
}

/** 优惠券简要信息（结算页用） */
export interface CouponBrief {
  id: number;
  name: string;
  discountAmount?: number;
  [key: string]: unknown;
}

/** 下单参数 */
export interface SetOrderParams {
  /** 课程 id 列表 */
  courseIds: Array<Id>;
  /** 使用的优惠券 id（可选） */
  couponId?: Id;
  [key: string]: unknown;
}

/** 下单返回 */
export interface SetOrderResult {
  orderId: number;
  orderNo: string;
  /** 应付金额（单位：分） */
  payAmount: number;
  [key: string]: unknown;
}

// 订单列表 - 分页列表
export const getOrderListes = (params: OrderListParams): Promise<ApiResponse<Order[]>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/page`,
    method: 'get',
    params,
  });

// 查询订单明细
export const getOrderDetails = (id: Id): Promise<ApiResponse<Order>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/${id}`,
    method: 'get',
  });

// 当前学生的订单分页数据
export const getOrderPages = (params: OrderListParams): Promise<ApiResponse<Order[]>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/page`,
    method: 'get',
    params,
  });

// 订单结算页，查询订单可用优惠券、订单id信息
export const confirmOrderInfo = (
  params: ConfirmOrderInfoParams
): Promise<ApiResponse<ConfirmOrderInfo>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/prePlaceOrder`,
    method: 'get',
    params,
  });

// 下单
export const setOrder = (params: SetOrderParams): Promise<ApiResponse<SetOrderResult>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/placeOrder`,
    method: 'post',
    data: params,
  });

// 报名免费课程
export const enrolledFreeCourse = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/freeCourse/${id}`,
    method: 'post',
  });

// 订单支付取消
export const cancelOrder = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/${id}/cancel`,
    method: 'put',
  });

// 删除订单
export const delOrder = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/${id}`,
    method: 'delete',
  });

// ============================================================
//  购物车相关
// ============================================================

/** 购物车项 */
export interface CartItem {
  id: number;
  courseId: number;
  courseName: string;
  cover?: string;
  price: number;
  [key: string]: unknown;
}

/** 加入购物车参数 */
export interface PutCartParams {
  courseId: Id;
  [key: string]: unknown;
}

// 将课程加入购物车
export const putCarts = (data: PutCartParams): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/carts`,
    method: 'post',
    data,
  });

// 获取购物车中的课程
export const getCarts = (data?: Record<string, unknown>): Promise<ApiResponse<CartItem[]>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/carts`,
    method: 'get',
    data,
  });

// 批量将课程从购物车中删除
export const delCarts = (data: Array<Id>): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/carts?ids=${data.join(',')}`,
    method: 'delete',
  });

// ============================================================
//  支付相关
// ============================================================

/** 支付渠道 */
export interface PayChannel {
  id: number;
  name: string;
  /** 渠道标识：alipay / wechat / ... */
  code: string;
  [key: string]: unknown;
}

/** 支付申请参数 */
export interface GetPayUrlParams {
  orderId: Id;
  /** 支付渠道 id */
  channelId: Id;
  [key: string]: unknown;
}

/** 支付申请返回，包含支付二维码 url */
export interface PayUrlResult {
  /** 二维码 url */
  qrCodeUrl: string;
  /** 支付流水号 */
  payNo?: string;
  [key: string]: unknown;
}

/** 支付状态查询参数 */
export interface GetPayStateParams {
  orderId: Id;
  [key: string]: unknown;
}

/** 支付状态返回 */
export interface PayStateResult {
  /** 支付状态：0 未支付 / 1 已支付 等，按后端定义 */
  status: number;
  /** 支付超时时间（时间戳或字符串） */
  expireTime?: number | string;
  [key: string]: unknown;
}

// 支付渠道列表
export const getPayMethod = (params?: Record<string, unknown>): Promise<ApiResponse<PayChannel[]>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/pay/channels`,
    method: 'get',
    params,
  });

// 支付申请, 返回支付二维码 url
export const getPayUrl = (data: GetPayUrlParams): Promise<ApiResponse<PayUrlResult>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/pay/order`,
    method: 'post',
    data,
  });

// 获取支付信息，包含支付状态和支付超时时间
export const getPayState = (params: GetPayStateParams): Promise<ApiResponse<PayStateResult>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/${params.orderId}/status`,
    method: 'get',
    params,
  });

// ============================================================
//  退款相关
// ============================================================

/** 退款申请参数 */
export interface RefundApplyParams {
  orderId: Id;
  /** 退款原因 */
  reason?: string;
  [key: string]: unknown;
}

/** 退款详情 */
export interface RefundDetail {
  id: number;
  orderId: number;
  /** 退款金额（单位：分） */
  amount: number;
  /** 退款状态：0 申请中 / 1 已通过 / 2 已拒绝 等，按后端定义 */
  status: number;
  reason?: string;
  createdAt?: string;
  [key: string]: unknown;
}

// 退款申请
export const refundsApply = (data: RefundApplyParams): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/refund-apply`,
    method: 'post',
    data,
  });

// 退款详情
export const refundsDetails = (id: Id): Promise<ApiResponse<RefundDetail>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/refund-apply/detail/${id}`,
    method: 'get',
  });
