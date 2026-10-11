// oxlint-disable typescript/no-redundant-type-constituents
/**
 * 搜索页的页面级类型。
 *
 * 统一响应体（`ApiResponse`）与课程分类（`CategoryNode`）已经在 `@/api/**` 定义，
 * 这里不再各写一份，避免接口契约变更时两边漂移。
 *
 * ⚠️ id 一律用 `Id`（`number | string`）：后端保留 `BrowserCompatible`，
 * 雪花 id 到前端是字符串、小 id 是数字，**不要 `Number()`**（会截断）。
 */
import type { Id } from '@/api/types'

// ===== 搜索筛选：分类 / 收付费 =====
export interface SearchKeyOption {
  id: Id | 'all' // 'all' 表示全部
  name: string
}

export interface SearchKeyGroup {
  subKey: 'categoryIdLv1' | 'free' | string
  title: string
  searchKeys: SearchKeyOption[]
}

// ===== 排序 =====
export interface SortOption {
  key: string
  value: string
}

// ===== 搜索参数 =====
export interface SearchParams {
  keyword: string
  /**
   * 分类 id。
   *
   * 后端 `CoursePageQuery` 收的是 Long：雪花号到前端是**字符串**，所以用 `Id`；
   * URL 上的 `?id=` 本来就是字符串，直接原样透传即可（`Number()` 会截断雪花号）。
   */
  categoryIdLv1: Id | undefined
  categoryIdLv2: Id | undefined
  categoryIdLv3: Id | undefined
  free?: boolean
  sortBy?: string
  pageNo: number
  pageSize: number
}

// ===== 搜索结果 =====
/**
 * 搜索结果卡片。
 *
 * 字段与后端 `CourseVO` 对齐（可选项保持可选），这样 `classSeach` 返回的
 * `PageDTO<CourseVO>` 可以直接当结果用，页面不必再强转。
 */
export interface CourseCard {
  id: Id
  name: string
  coverUrl?: string
  description?: string
  price?: number
  sections?: number
  sold?: number
  teacher?: string
}

export interface SearchResult {
  list: CourseCard[]
  total: number
}

// ===== 搜索组件 emit 回参 =====
export interface SearchKeyPayload {
  key: string
  /** 分类 id 可能是数字 / 字符串（雪花号），收付费是字符串 '1' / '0'，所以两种都收 */
  value: Id
}

// ===== 路由 query =====
/** 分类面板 / 头部跳转过来时携带的层级（见迁移规范第 8 节的 query 契约） */
export type CategoryQueryType = 'categoryIdLv1' | 'categoryIdLv2' | 'categoryIdLv3'

export interface SearchRouteQuery {
  /** 关键词：头部搜索用 `key`（老项目是从 store 里取的） */
  key?: string
  /** 分类层级 */
  type?: CategoryQueryType
  /** 分类 id：URL 上是字符串，读取时原样保留（可能是雪花号，不要数值化） */
  id?: Id
}
