/**
 * 问答详情页（/ask/askDetails）用到的数据类型。
 *
 * 字段名以 TJ_Project_Api 的 VO 为准：
 *   - 问题详情 → tj-learning `QuestionVO`
 *   - 回答/回复 → tj-learning `ReplyVO`
 *   - 分页结果 → tj-common `PageDTO<T>`（`{ total, pages, list }`，直接用 `@/api/types`）
 *
 * ⚠️ 后端 `Fastjson2Config` **保留**了 `BrowserCompatible`：雪花 id（各种 id、userId）到前端
 * 是**字符串**，小 id 是 JSON 数字（判据见 `@/api/types` 的 `Id`），
 * 所以 id 一律用 `Id` 且不要数值化；判断归属请用 `sameId`（`===` 会误判 string 与 number）。
 * 另外 `createTime` / `replyTimes` / `liked` / `likedTimes` 都可能缺失，
 * 声明成可选是为了与后端 VO 严格同形（后端 fastjson2 不输出 null 字段）。
 */
import type { Id } from '@/api/types'

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 提问 / 回复详情 =====

/** 问题主体（对应 QuestionVO） */
export interface AskInfo {
  id: Id
  /** 提问者 id */
  userId?: Id
  userName?: string
  userIcon?: string
  title: string
  /** 问题正文（老前端的 `content` 是错的） */
  description?: string
  /** 后端返回的是 LocalDateTime，序列化后是 "2024-01-01 10:00:00" 这类字符串 */
  createTime?: string
  answerTimes?: number
  anonymity?: boolean
}

/** 回答项（对应 ReplyVO） */
export interface AnswerItem {
  id: Id
  /** 回答者 id */
  userId?: Id
  userName?: string
  userIcon?: string
  content: string
  createTime?: string
  /** 该回答下的评论数量 */
  replyTimes?: number
  /** 当前用户是否点过赞（后端由 tj-remark 带出来） */
  liked?: boolean
  likedTimes?: number
  anonymity?: boolean
}

/** 回复项（对应 ReplyVO） */
export interface ReplyItem extends AnswerItem {
  /**
   * 被回复人。
   * 后端 ReplyVO 只返回 targetUserName，没有 targetUserId；
   * 老项目是把当前这条回复的作者当成被回复人，这里保持一致。
   */
  targetUserId?: Id
  targetUserName?: string
}

// 子组件 ReplayForm 回调
export interface CommentPayload {
  content: string
  anonymity: boolean
}
