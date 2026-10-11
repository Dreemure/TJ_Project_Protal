/**
 * 考试批阅详情（`/personal/myExamDetails`）的数据类型。
 *
 * 详情接口返回的是**对象** `ExamRecordDetailVO`（头顶字段 + `details[]`），不是数组；
 * `details` 里的单题结果字段是**扁平**的（`questionName` / `questionType` / `correctAnswer` ...），
 * 没有嵌套的 `question` 对象。
 */
import type { ExamRecordDetailItem } from '@/api/subject'

/** 批阅详情的单题结果（= 后端 `ExamRecordDetailItemVO`） */
export type ExamDetailItem = ExamRecordDetailItem

/** 路由 query 参数（docs/migration-conventions.md 第 8 节的跳转契约） */
export interface ExamDetailQuery {
  id: string
  courseName?: string
  sectionName?: string
  duration?: string
  commitTime?: string
  score?: string
}
