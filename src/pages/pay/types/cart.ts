// 购物车相关类型。
//
// 条目直接对齐后端 `CartVO`：`price` 是加入购物车时的价格、`nowPrice` 是当前价格（可能已降价）、
// `expired` 表示课程已失效（失效课程不参与结算）。
import type { CartVO } from '@/api/order'

/** 购物车条目（= 后端 `CartVO`） */
export type CartItem = CartVO
