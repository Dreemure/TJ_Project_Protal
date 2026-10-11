/**
 * 提问页（/ask）用到的数据类型。
 *
 * 字段名以 TJ_Project_Api 的 DTO/VO 为准：
 *   - 新增/编辑提问 → tj-learning `QuestionFormDTO`（courseId/chapterId/sectionId/title/description/anonymity）
 *   - 章节选项     → tj-course `CataVO`（章 → sections），页面直接用 `@/api/classDetails` 的 `CourseCatalog`
 *
 * ⚠️ id 一律用 `Id`（`number | string`）：后端保留了 `BrowserCompatible`，
 * 雪花 id 到前端是**字符串**、小 id 是数字，不要 `Number()`（会截断）。
 */
import type { Id } from '@/api/types'

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 路由 query =====
export interface AskRouteQuery {
  /** 课程 id（提问必须挂在某门课程下） */
  id?: string
  /** edit 表示编辑已有问题 */
  type?: 'add' | 'edit'
  /** 编辑模式下要修改的问题 id */
  queryId?: string
  /** 课程名称，仅用于展示 */
  title?: string
}

// ===== 章节级联选项 =====
export interface SectionOption {
  value: Id
  label: string
}

export interface ChapterOption {
  value: Id
  label: string
  children: SectionOption[]
}

// 提交问题表单（对应 QuestionFormDTO；id 是雪花号 → 字符串，小 id → 数字，所以统一用 Id）
export interface AskForm {
  courseId: Id
  /** 章 id；未选择时为 undefined（后端必填，提交前由 isSend 拦住） */
  chapterId?: Id
  /** 小节 id；未选择时为 undefined */
  sectionId?: Id
  title: string
  anonymity: boolean
  description: string
}

/**
 * 问题详情（编辑时回显）。
 *
 * 注意后端 `QuestionVO` 只返回 id/title/description/anonymity 等字段，
 * **不返回** courseId/chapterId/sectionId，所以编辑时课程取路由 query、
 * 章节必须让用户重新选择（老项目从 data 里取这三个字段，取到的都是 undefined）。
 *
 * 该形状已由 `@/api/classDetails` 的 `Question` 覆盖，页面直接用它即可。
 */
export interface AskDetail {
  id: Id
  title: string
  description: string
  anonymity: boolean
}
