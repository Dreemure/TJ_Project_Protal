export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 我的收藏
export interface CollectItem {
  id: number
  courseId: number
  courseName: string
  coverUrl: string
  collectTime: string
}

export interface CollectListResult {
  list: CollectItem[]
  total: number
}

// 分页参数
export interface PageParams {
  page: number
  pageSize: number
}
