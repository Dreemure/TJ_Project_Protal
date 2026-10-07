export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 课程分类（三级）
export interface CourseCategory {
  id: number
  name: string
  icon?: string
  children?: CourseCategory[]
}

// 课程卡片（直播公开课 / 新课推荐 / 精品好课共用）
export interface CourseCard {
  id: number
  name: string
  coverUrl: string
  description?: string
  price: number          // 单位：分，0 表示免费
  sections: number       // 节数
  sold: number           // 已售
  teacher: string        // 讲师
  duration: number       // 时长
}

export interface BannerImage {
  id: number
  url: string
  title?: string
  link?: string        // 点击跳转地址
}
