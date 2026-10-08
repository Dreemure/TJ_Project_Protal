import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import { AUTH_API_PREFIX, USER_API_PREFIX } from './prefix';

// ============================================================
//  登录类型常量
// ============================================================

/** 登录方式：1 密码登录 2 手机验证码登录 */
export const LOGIN_TYPE = {
  PW: 1,
  PHONE: 2,
} as const;

export type LoginType = (typeof LOGIN_TYPE)[keyof typeof LOGIN_TYPE];

const PHONE_LOGIN_TYPE = LOGIN_TYPE.PHONE;
const PW_LOGIN_TYPE = LOGIN_TYPE.PW;

// ============================================================
//  通用类型
// ============================================================

/** 通用 ID 参数 */
export type Id = number | string;

// ============================================================
//  实体 / 参数 / 返回类型
// ============================================================

/** 登录返回：一般返回 token */
export interface LoginResult {
  token: string;
  /** 有些系统还会返回用户信息 */
  userInfo?: UserInfo;
  [key: string]: unknown;
}

/** 手机验证码登录参数 */
export interface PhoneLoginParams {
  /** 手机号 */
  phone: string;
  /** 验证码 */
  code: string;
  /** 登录方式，由函数内部注入，调用方无需传 */
  type?: LoginType;
  [key: string]: unknown;
}

/** 账号密码登录参数 */
export interface UserLoginParams {
  /** 用户名 / 手机号 */
  username: string;
  /** 密码 */
  password: string;
  /** 登录方式，由函数内部注入，调用方无需传 */
  type?: LoginType;
  [key: string]: unknown;
}

/** 发送验证码参数 */
export interface VerifyCodeParams {
  /** 手机号 */
  phone: string;
  [key: string]: unknown;
}

/** 注册参数 */
export interface UserRegisterParams {
  username: string;
  password: string;
  phone?: string;
  code?: string;
  [key: string]: unknown;
}

/** 用户信息 */
export interface UserInfo {
  id: number;
  username: string;
  nickname?: string;
  avatar?: string;
  phone?: string;
  email?: string;
  [key: string]: unknown;
}

/** 更新用户信息参数 */
export interface UpdateUserInfoParams {
  nickname?: string;
  avatar?: string;
  [key: string]: unknown;
}

/** 查询用户信息参数（当前接口一般不需要，留作占位） */
export type GetUserInfoParams = Record<string, unknown>;

// ============================================================
//  接口
// ============================================================

// 手机号验证码登录
export const phoneLogins = (
  params: PhoneLoginParams
): Promise<ApiResponse<LoginResult>> => {
  params.type = PHONE_LOGIN_TYPE;
  return request({
    url: `${AUTH_API_PREFIX}/v2/accounts/login`,
    method: 'post',
    params, // 注意：原代码用的是 params（query 传参），保留原行为
    withCredentials: true,
  });
};

// 账号登录
export const userLogins = (
  data: UserLoginParams
): Promise<ApiResponse<LoginResult>> => {
  data.type = PW_LOGIN_TYPE;
  return request({
    url: `${AUTH_API_PREFIX}/v2/accounts/login`,
    method: 'post',
    data, // 这个接口用的是 data（body 传参）
    withCredentials: true,
  });
};

// 发送验证码
export const verifycode = (
  params: VerifyCodeParams
): Promise<ApiResponse<null>> =>
  request({
    url: `${AUTH_API_PREFIX}/v2/code/verifycode`,
    method: 'post',
    params,
  });

// 账号注册
export const userRegist = (
  params: UserRegisterParams
): Promise<ApiResponse<null>> =>
  request({
    url: `${AUTH_API_PREFIX}/v2/users/register`,
    method: 'post',
    data: params,
  });

// 获取用户信息
export const getUserInfo = (
  params?: GetUserInfoParams
): Promise<ApiResponse<UserInfo>> =>
  request({
    url: `${USER_API_PREFIX}/v2/users/me`,
    method: 'get',
    params,
  });

// 更改用户信息
export const updateUserInfo = (
  params: UpdateUserInfoParams
): Promise<ApiResponse<null>> =>
  request({
    url: `/students`,
    method: 'put',
    data: params,
  });

// 账号退出登录
export const userLogout = (): Promise<ApiResponse<null>> =>
  request({
    url: `${AUTH_API_PREFIX}/v2/accounts/logout`,
    method: 'post',
    withCredentials: true,
  });
