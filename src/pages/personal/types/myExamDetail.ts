export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 题目选项类型：单选/多选/不定项/判断/主观
export type QuestionType = 1 | 2 | 3 | 4 | 5

// 难易程度：1 简单，2 中等，3 困难
export type DifficultyLevel = 1 | 2 | 3

// 题目
export interface ExamQuestion {
  id: number
  name: string            // 题干，可能含 HTML
  options: string[]       // 选项，可能含 HTML
  answer: string          // 正确答案
  type: QuestionType
  difficulty: DifficultyLevel
  score: number           // 本题分值
  analysis?: string       // 答案解析，可能含 HTML
}

// 答题项
export interface ExamDetailItem {
  id: number
  question: ExamQuestion
  answer: string          // 学员作答
  correct: boolean        // 是否答对
  score: number           // 实际得分
}

// 路由 query 参数
export interface ExamDetailQuery {
  id: string
  courseName?: string
  sectionName?: string
  duration?: string
  commitTime?: string
  score?: string
}

// 用户信息
export interface UserInfo {
  id: number
  name: string
  icon?: string
}
