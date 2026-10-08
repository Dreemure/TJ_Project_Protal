import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import proxy from '../config/proxy';
import { router } from '../router';
import { tryRefreshToken } from './refreshToken';
import { getToast, getConfirm } from './primevue-feedback';

// ========== 环境 / host ==========
type ProxyEnv = keyof typeof proxy;
const env = (import.meta.env.MODE || 'development') as ProxyEnv | 'mock';
const host =
  env === 'mock'
    ? 'https://mock.boxuegu.com/mock/3359'
    : proxy[env as ProxyEnv].host;

// ========== 业务状态码 ==========
const CODE = {
  LOGIN_TIMEOUT: 1000,
  REQUEST_SUCCESS: 200,
  REQUEST_FOBID: 1001,
} as const;

// 后端统一返回结构（按需调整）
export interface ApiResponse<T = unknown> {
  code: number;
  msg?: string;
  data: T;
}

// 登录异常弹窗开关
let isLogin = true;

// ========== 创建实例 ==========
const instance: AxiosInstance = axios.create({
  baseURL: host,
  timeout: 5000,
  withCredentials: false,
});

// ========== 请求拦截器 ==========
instance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const TOKEN = sessionStorage.getItem('token');
    config.headers.set('Content-Type', 'application/json');
    if (TOKEN) {
      config.headers.set('authorization', TOKEN);
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

// ========== 刷新 token 逻辑 ==========
async function refreshToken(err: AxiosError): Promise<unknown> {
  const success = await tryRefreshToken();

  if (success) {
    // 刷新成功，重发原请求
    return instance(err.config as InternalAxiosRequestConfig);
  }

  // 刷新失败 → 提示重新登录
  const confirm = getConfirm();
  confirm?.require({
    message: '请先登录！',
    header: '未登录或登录超时',
    icon: 'pi pi-exclamation-circle',
    acceptLabel: '重新登录',
    rejectLabel: '取消',
    accept: () => router.push('/login'),
    reject: () => {},
  });

  return Promise.reject(err);
}

// ========== 登录超时弹窗 ==========
function alertLoginMessage(): void {
  isLogin = false;
  sessionStorage.removeItem('userInfo');
  sessionStorage.removeItem('token');

  const confirm = getConfirm();
  confirm?.require({
    message: '您的账号登录超时或在其他机器登录，请重新登录或更换账号登录！',
    header: '登录超时',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '重新登录',
    rejectLabel: '继续浏览',
    accept: () => router.push('/login'),
    reject: () => router.go(0),
  });
}

// ========== 响应拦截器 ==========
instance.interceptors.response.use(
  async (response) => {
    const { code, msg } = response.data;

    // 1. 业务成功，直接返回 data
    if (code === CODE.REQUEST_SUCCESS) {
      return response.data;
    }

    // 2. 未登录（401）
    if (code === 401 && isLogin) {
      isLogin = false;
      alertLoginMessage();
    } else {
      // 3. 其它错误码，统一 toast 提示
      const toast = getToast();
      toast?.add({
        severity: 'error',
        summary: '请求失败',
        detail: msg ?? `错误码：${code}`,
        life: 3000,
      });
    }

    return response.data;
  },
  async (err: AxiosError) => {
    if (err.response?.status === 401 && isLogin) {
      return refreshToken(err);
    }

    // 网络层错误也提示一下
    const toast = getToast();
    toast?.add({
      severity: 'error',
      summary: '网络异常',
      detail: err.message ?? '请求失败，请稍后重试',
      life: 3000,
    });

    return Promise.reject(err);
  }
);

export default instance;
