/**
 * 我的收藏（`/personal/myCollect`）的数据类型。
 *
 * 直接对齐 `@/api/collect` 的后端契约（`CollectVO` / `CollectPageQuery`），
 * 页面不再维护一份字段名会漂移的本地类型：
 *   - 列表项里的课程 id 是 `bizId`（`id` 是收藏记录 id）；
 *   - 时间字段是 `createTime`（不是 `collectTime`）；
 *   - `title` / `coverUrl` 是后端跨服务补的，**取不到时字段缺失**（不是空串），页面必须兜底。
 */
import type { CollectVO } from '@/api/collect'

/** 收藏列表项（= 后端 `CollectVO`） */
export type CollectItem = CollectVO

/** 我的收藏分页参数：后端 `PageQuery` 是 `pageNo` / `pageSize`（写 `page` 会被忽略） */
export interface PageParams {
  pageNo: number
  pageSize: number
}
