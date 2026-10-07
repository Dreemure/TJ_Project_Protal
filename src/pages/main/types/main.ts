export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 课程分类
export interface CourseCategory {
  id: number
  name: string
  icon?: string
  children?: CourseCategory[]
}

// 推荐课程卡片（新课推荐 / 精品好课 / 精品新课共用）
export interface CourseCard {
  id: number
  name: string
  coverUrl: string
  description?: string
  price: number          // 单位：分，0 表示免费
  sections: number
  sold: number
  teacher: string
}

// 兴趣标签（二级分类）
export type InterestItem = number | string | { id: number; name: string }

// 保存兴趣参数
export interface SetInterestsParams {
  interestedIds: string  // 逗号分隔
}
