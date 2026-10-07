export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 榜单条目
export interface RankItem {
  userId: number
  userName: string
  userIcon?: string
  points: number
  rank: number
}

export interface RankListResult {
  list: RankItem[]
  rank: number          // 当前用户排名
  points: number        // 当前用户积分
}

export interface SeasonsParams {
  season: number
  pageNo: number
  pageSize: number
}

// 赛季下拉项
export interface SeasonOption {
  id: number
  name: string
}
