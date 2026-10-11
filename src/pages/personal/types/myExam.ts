/**
 * 我的考试（`/personal/myExam`）的数据类型。
 *
 * 列表接口返回 `PageDTO<ExamRecordVO>`：交卷时间字段是 `commitTime`（不是 `submitTime`），
 * 类型是 `examType`（1 练习 / 2 考试，不是 `type`），分页入参是 `pageNo` / `pageSize`。
 */
import type { ExamRecordVO } from '@/api/subject'

/** 考试记录列表项（= 后端 `ExamRecordVO`） */
export type ExamItem = ExamRecordVO

/** 分页参数 */
export interface ExamPageParams {
  pageNo: number
  pageSize: number
}
