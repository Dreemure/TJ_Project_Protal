// types/cart.ts
export interface CartItem {
  id: number
  courseId: number
  courseName: string
  coverUrl: string
  price: number        // 加入时价格，单位：分
  nowPrice: number     // 当前价格，单位：分
  expired: boolean     // 是否失效
}

export interface CouponItem {
  id: number
  name: string
  discountType: number
  discountValue: number
  rule: string
  specific: boolean
  termDays: number
  termEndTime: string
  received: boolean
  available: boolean
}

export interface CourseCategory {
  id: number
  name: string
  icon?: string
}

export interface BannerImage {
  id: number
  url: string
  title?: string
  link?: string
}

export interface CourseCard {
  id: number
  name: string
  coverUrl: string
  description?: string
  price: number
  teacherName?: string
}
