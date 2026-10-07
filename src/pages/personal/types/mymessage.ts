// export interface ApiResponse<T> {
//   code: number
//   data: T
//   msg?: string
// }

// // 消息类型：1 系统通知，2 问答回复，3 点赞，4 课程提醒
// export type MessageType = 1 | 2 | 3 | 4

// export interface MessageItem {
//   id: number
//   type: MessageType
//   title: string
//   content: string
//   read: boolean          // 是否已读
//   createTime: string
//   link?: string          // 点击跳转地址
//   senderName?: string    // 发送者，系统消息可能为空
//   senderIcon?: string
// }

// export interface MessageListResult {
//   list: MessageItem[]
//   total: number
//   unreadCount: number    // 未读总数
// }

// export interface MessagePageParams {
//   pageNo: number
//   pageSize: number
//   type?: MessageType     // 按类型筛选，不传为全部
//   read?: boolean         // 按已读/未读筛选
// }
