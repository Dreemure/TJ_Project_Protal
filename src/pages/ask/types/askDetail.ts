export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 提问 / 回复详情 =====

// 问题主体
export interface AskInfo {
  id: number
  userId: number
  userName?: string
  userIcon?: string
  title: string
  description: string
  createTime: string
}

// 回答项
export interface AnswerItem {
  id: number
  userId: number
  userName?: string
  userIcon?: string
  content: string
  createTime: string
  replyTimes: number
  liked: boolean
  likedTimes: number
}

// 回复项
export interface ReplyItem {
  id: number
  userId: number
  userName?: string
  userIcon?: string
  targetUserId: number
  targetUserName?: string
  content: string
  createTime: string
  replyTimes: number
  liked: boolean
  likedTimes: number
}

// 分页结果
export interface AnswerListResult {
  list: AnswerItem[]
  total: number
}

export interface ReplyListResult {
  list: ReplyItem[]
  total: number
}

// 分页参数
export interface AnswerPageParams {
  questionId: string | number
  pageNo: number
  pageSize: number
}

export interface ReplyPageParams {
  pageNo: number
  pageSize: number
  answerId: string | number
}

// 提交回答 / 回复
export interface PostAnswerParams {
  questionId: string | number
  targetReplyId: string | number
  targetUserId: string | number
  answerId: string | number
  content: string
  anonymity: boolean | string
}

// 子组件 ReplayForm 回调
export interface CommentPayload {
  content: string
  anonymity: boolean
}

// 点赞参数
export interface LikedParams {
  bizId: number
  liked: boolean
  bizType: string      // 'QA'
}

// 点赞目标，回答或回复共用
export type LikedTarget = AnswerItem | ReplyItem
