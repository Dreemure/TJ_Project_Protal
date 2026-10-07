export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 课程详情 =====
export interface CourseDetail {
  id: number
  name: string
  coverUrl: string
  description?: string
  introduction?: string
  cateNames?: string          // 形如 "后端开发/Java/Spring"
  cataTotalNum: number        // 课程节数
  validDuration: number       // 有效期（月），> 99 表示永久
  price: number               // 价格，单位：分；0 表示免费
  score: number               // 评分，0~100
  evaluationNum?: number      // 评价人数
}

// ===== 讲师 =====
export interface Teacher {
  id: number
  name: string
  icon?: string
  description?: string
  isShow: boolean             // 是否展示
}

// 幻灯片分组：每页最多 2 个讲师
export type TeacherSlide = Teacher[]

// ===== 课程目录 =====
export interface SectionItem {
  id: number
  name: string
  finished: boolean
}

export interface ChapterItem {
  id: number
  name: string
  sections: SectionItem[]
}

// ===== 学习进度 =====
export interface CourseLearning {
  courseId: number
  finishedSection: number
  totalSection: number
  progress: number
}

// ===== 顶部 tab =====
export interface TableBarItem {
  id: number
  name: string
}

// ===== 静态数据：常见问题 =====
export interface FaqItem {
  ask: string
  answer: string
}

// ===== 静态数据：猜你喜欢 =====
export interface LikeCardItem {
  id: number
  name: string
  coverUrl: string
  icon: string
  duration: number
  sections: number
  sold: number
  price: number
  teacher: string
}

// ===== 路由参数 =====
export interface CourseDetailQuery {
  id: string
}

// ===== 加入购物车参数 =====
export interface AddCartParams {
  courseId: number | string
}

// ===== store 中缓存的学习数据 =====
export interface LearningDataCache {
  classDetailsData: CourseDetail | Record<string, never>
  teacherData: Teacher[]
  planData: CourseLearning | null
}
