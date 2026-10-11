/**
 * 首页用到的页面级类型。
 *
 * 分类树、课程卡片这类跨页面共用的结构统一放在 `@/components/types`，
 * 这里只声明首页独有的数据形态。
 *
 * ⚠️ id 一律用 `Id`（`number | string`）：后端保留 `BrowserCompatible`，
 * 雪花 id 到前端是字符串、小 id 是数字，不要数值化。
 */
import type { Id } from '@/api/types'

/** 兴趣标签（二级分类），`getInterests` 返回的每一项 */
export interface InterestTag {
  id: Id
  name: string
}

/**
 * 兴趣模块右侧列表里的课程。
 *
 * 接口返回 `CourseVO`（字段多且大多可选），这里收敛成页面真正用到的字段，
 * 模板里就不必到处判空。
 */
export interface InterestCourse {
  id: Id
  name: string
  /** 讲师封面图，用作左侧大图 */
  coverUrl?: string
  /** 讲师头像 */
  icon?: string
  /** 讲师名 */
  teacher?: string
  /** 节数 */
  sections?: number
  /** 学习人数 */
  sold?: number
}
