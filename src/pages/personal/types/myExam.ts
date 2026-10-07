export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 考试记录
export interface ExamItem {
  id: number
  examId: number
  examName: string
  courseId: number
  courseName: string
  score: number          // 得分
  totalScore: number     // 总分
  status: number         // 1 已交卷，2 未交卷，3 已过期
  submitTime: string     // 交卷时间
}

export interface ExamListResult {
  list: ExamItem[]
  total: number
}

// 分页参数
export interface ExamPageParams {
  pageNo: number
  pageSize: number
}
