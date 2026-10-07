// oxlint-disable typescript/no-redundant-type-constituents
export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 分类 =====
export interface CourseCategory {
  id: number | string
  name: string
  icon?: string
  children?: CourseCategory[]
}

// ===== 搜索筛选：分类 / 收付费 =====
export interface SearchKeyOption {
  id: number | string       // 'all' 表示全部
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
  categoryIdLv1: string | number | undefined
  categoryIdLv2: string | number | undefined
  categoryIdLv3: string | number | undefined
  free?: boolean
  sortBy?: string
  pageNo: number
  pageSize: number
}

// ===== 搜索结果 =====
export interface CourseCard {
  id: number
  name: string
  coverUrl: string
  description?: string
  price: number
  sections: number
  sold: number
  teacher: string
}

export interface SearchResult {
  list: CourseCard[]
  total: number
}

// ===== 搜索组件 emit 回参 =====
export interface SearchKeyPayload {
  key: string
  value: string
}

// ===== 路由 query =====
export interface SearchRouteQuery {
  keyword?: string
  type?: 'categoryIdLv1' | 'categoryIdLv2' | 'categoryIdLv3'
  id?: string
}
