export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 积分获取项
export interface AccessItem {
  value: number
  type: string          // 如：课程学习、每日签到
  points: number        // 今日已获得
  maxPoints: number     // 今日上限
}

// 今日积分记录
export interface TodayPointsItem {
  type: string
  points: number
}

// 学霸天梯榜
export interface RankItem {
  userId: number
  userName: string
  userIcon?: string
  points: number
  rank: number
}

export interface SeasonsData {
  list: RankItem[]
  rank: number          // 当前用户排名
  points: number        // 当前用户积分
}

export interface SeasonsParams {
  season: number
  pageNo: number
  pageSize: number
}
