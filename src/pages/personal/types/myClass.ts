export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 最近学习
export interface LearningItem {
  id: number
  courseId: number
  courseName: string
  coverUrl: string
  progress: number
  lastLearnTime: string
}

// 学习计划
export interface PlanItem {
  id: number
  courseId: number
  courseName: string
  sections: number      // 总节数
  weekFreq: number      // 每周学习节数
  finished: number      // 已完成节数
}

export interface PlanListResult {
  list: PlanItem[]
  total: number
  weekFinished: number   // 本周已完成
  weekTotalPlan: number  // 本周总计划
  weekPoints: number     // 本周积分
}

// 我的课程
export interface MyClassItem {
  id: number
  courseId: number
  courseName: string
  coverUrl: string
  sections: number
  finished: number
}

export interface MyClassListResult {
  list: MyClassItem[]
  total: number
}

// 分页参数
export interface PageParams {
  page: number
  pageSize: number
}

// 创建 / 修改计划
export interface CreatePlanParams {
  freq: number
  courseId: number
}

// 计划弹窗回调
export interface PlanHandlePayload {
  data: PlanItem & { course: { id: number } }
  type: 'add' | 'edit' | 'del'
}
