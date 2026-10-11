/**
 * 个人设置（`/personal/mySet`）的数据类型。
 *
 * 用户字段直接对齐后端 `UserDetailVO` / `UserFormDTO`：昵称 `name`、头像 `icon`、
 * 手机号 `cellPhone`（老前端猜的 `nickname` / `avatar` / `phone` 后端不返回）。
 * 注意 `UserFormDTO` 的 `oldPassword` / `password` 是 `@NotNull`：更新资料必须同时改密。
 */
import type { UserDetailVO, UserFormDTO } from '@/api/user'

/** 用户信息（= 后端 `UserDetailVO`） */
export type UserInfo = UserDetailVO

/** 更新用户信息参数（= 后端 `UserFormDTO`，含必填的原密码 / 新密码） */
export type UpdateUserParams = UserFormDTO

/** 上传头像响应 */
export interface UploadResult {
  /** 文件访问路径 */
  path: string
}

/** 顶部 tab */
export interface TableBarItem {
  id: number
  name: string
}
