export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// 登录方式：账号密码 / 短信 / 注册
export type LoginType = 'pass' | 'phone' | 'register'

// 账号密码登录
export interface LoginPassForm {
  username: string
  password: string
  remember?: boolean
}

// 短信登录
export interface LoginPhoneForm {
  phone: string
  code: string
}

// 注册
export interface RegisterForm {
  username: string
  password: string
  confirmPassword: string
  phone?: string
  code?: string
}

// 登录 / 注册接口返回
export interface LoginResult {
  token: string
  userInfo: {
    id: number
    name: string
    icon: string
  }
}

// 路由 query
export interface LoginRouteQuery {
  md?: LoginType              // 头部通过 URL 触发切换
  redirect?: string           // 登录后回跳地址
}
