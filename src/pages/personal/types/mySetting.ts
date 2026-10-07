export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 用户信息
export interface UserInfo {
  id: number
  name: string
  nickname?: string
  icon: string
  gender: number         // 0 男，1 女
  phone?: string
  email?: string
}

// 更新用户信息参数
export interface UpdateUserParams {
  name: string
  icon: string
  gender: number
}

// 上传头像响应
export interface UploadResult {
  path: string           // 文件访问路径
}

// oxlint-disable-next-line typescript/no-empty-object-type
export interface UploadResponse extends ApiResponse<UploadResult> {}

// 顶部 tab
export interface TableBarItem {
  id: number
  name: string
}
