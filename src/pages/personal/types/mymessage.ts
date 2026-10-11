/**
 * 消息中心（`/personal/myMessage`）的数据类型。
 *
 * 类型直接对齐 `@/api/message` 的后端契约（`MessageVO` / `MessagePageQuery`）：
 *   - 已读状态是 `read`（不是 `isRead`），时间是 `createTime`（表字段才叫 `push_time`）；
 *   - 通知类型取值来自 `user_inbox.type`：**0 系统通知 / 1 笔记通知 / 2 问答通知 / 3 其它通知 / 4 私信**，
 *     所以 `MessageType` 与类型文案都从 api 层 re-export，页面不再自己维护一套错位的映射
 *     （此前页面的 1 系统 / 2 问答回复 / 3 点赞 / 4 课程提醒 与后端完全不同，标签会张冠李戴）。
 */
import type { MessagePageQuery, MessageVO } from '@/api/message'
import { MESSAGE_TYPE_TEXT } from '@/api/message'
import type { MessageType } from '@/api/message'

export { MESSAGE_TYPE_TEXT }
export type { MessageType }

/** 消息列表项（= 后端 `MessageVO`） */
export type MessageItem = MessageVO

/** 消息分页参数（= 后端 `MessagePageQuery`：type / read / pageNo / pageSize） */
export type MessagePageParams = MessagePageQuery

/** 分类筛选项（`value` 为空表示「全部」） */
export interface MessageTabItem {
  label: string
  value?: MessageType
}

/**
 * 消息中心的分类标签。
 *
 * 顺序与 `user_inbox.type` 一一对应（0~4），「全部」用 `value: undefined` 表示。
 * 注意「系统通知」的 type 就是 **0**，所以页面不能用 0 当「全部」的哨兵值。
 */
export const MESSAGE_TABS: MessageTabItem[] = [
  { label: '全部' },
  { label: MESSAGE_TYPE_TEXT[0], value: 0 },
  { label: MESSAGE_TYPE_TEXT[1], value: 1 },
  { label: MESSAGE_TYPE_TEXT[2], value: 2 },
  { label: MESSAGE_TYPE_TEXT[3], value: 3 },
  { label: MESSAGE_TYPE_TEXT[4], value: 4 },
]
