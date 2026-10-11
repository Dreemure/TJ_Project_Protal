/**
 * 我的课程（`/personal/myClass`）的数据类型。
 *
 * 直接对齐后端 `LearningLessonVO` / `LearningPlanVO`：
 *   - 课程封面是 `courseCoverUrl`（不是 `coverUrl`），进度看 `learnedSections` / `sections`（不是百分比）；
 *   - 计划里的本周进度是 `weekLearnedSections`，总进度是 `learnedSections`（不是 `finished`）。
 */
import type { LearningLessonVO, LearningPlanVO } from '@/api/class'

/** 最近学习的课程（= 后端 `LearningLessonVO`，接口返回单个对象） */
export type LearningItem = LearningLessonVO

/** 我的课程（全部课程）条目（= 后端 `LearningLessonVO`） */
export type MyClassItem = LearningLessonVO

/** 学习计划条目（= 后端 `LearningPlanVO`） */
export type PlanItem = LearningPlanVO

/** 分页参数：后端 `PageQuery` 是 `pageNo` / `pageSize` */
export interface PageParams {
  pageNo: number
  pageSize: number
}
