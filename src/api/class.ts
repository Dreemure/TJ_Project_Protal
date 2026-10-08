import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import {
  EXAM_API_PREFIX,
  PROMOTION_API_PREFIX,
  MEDIA_API_PREFIX,
  LEARNING_API_PREFIX,
  COURSE_API_PREFIX,
  SEARCH_API_PREFIX,
  TRADE_API_PREFIX,
} from './prefix';

// ============================================================
//  通用类型
// ============================================================

/** 常用分页参数 */
export interface PageParams {
  page?: number;
  pageSize?: number;
  [key: string]: unknown;
}

/** 通用 ID 参数 */
export interface IdParams {
  id: number | string;
}

// ============================================================
//  课程分类 / 课程列表
// ============================================================

/** 课程分类 */
export interface CourseCategory {
  id: number;
  name: string;
  [key: string]: unknown;
}

/** 课程列表项（按需补充字段） */
export interface CourseItem {
  id: number;
  name: string;
  cover?: string;
  price?: number;
  [key: string]: unknown;
}

// 课程分类
export const getClassCategorys = (params?: PageParams): Promise<ApiResponse<CourseCategory[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/categorys/all`,
    method: 'get',
    params,
  });

// 获取课程推荐接口
export const getRecommendClassList = (type: string | number): Promise<ApiResponse<CourseItem[]>> =>
  request({
    url: `${SEARCH_API_PREFIX}/v2/recommend/${type}`,
    method: 'get',
  });

// 获取课程列表 - 分类id 查询对应的列表（倒序 十条）
export const getClassList = (id: number | string): Promise<ApiResponse<CourseItem[]>> =>
  request({
    url: `${SEARCH_API_PREFIX}/v2/interests/${id}/courses`,
    method: 'get',
  });

// ============================================================
//  学习计划 / 学习相关
// ============================================================

/** 学习计划 */
export interface LearningPlan {
  id: number;
  name: string;
  [key: string]: unknown;
}

/** 课程学习信息，null 代表未购买 */
export interface CourseLearning {
  courseId: number;
  lessonId?: number;
  [key: string]: unknown;
}

/** 课程目录 */
export interface CourseCatalog {
  id: number;
  name: string;
  children?: CourseCatalog[];
  [key: string]: unknown;
}

// 获取学习计划
export const getLearningPlan = (id: number | string): Promise<ApiResponse<LearningPlan>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/plans`,
    method: 'get',
  });

// 查询当前用户学习的指定课程信息，返回 null 则代表没有购买
export const getCourseLearning = (
  courseId: number | string
): Promise<ApiResponse<CourseLearning | null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/${courseId}`,
    method: 'get',
  });

// 课程搜索
export const classSeach = (params: PageParams): Promise<ApiResponse<CourseItem[]>> =>
  request({
    url: `${SEARCH_API_PREFIX}/v2/courses/portal`,
    method: 'get',
    params,
  });

// 学习相关接口 - 获取课程目录
export const getLearningClassDetails = (
  id: number | string
): Promise<ApiResponse<CourseCatalog[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/${id}/catalogs`,
    method: 'get',
  });

// ============================================================
//  兴趣接口
// ============================================================

/** 兴趣 */
export interface Interest {
  id: number;
  name: string;
  [key: string]: unknown;
}

/** 新增兴趣参数 */
export interface SetInterestsParams {
  interests: Array<number | string>;
  [key: string]: unknown;
}

// 新增兴趣爱好
export const setInterests = (params: SetInterestsParams): Promise<ApiResponse<null>> =>
  request({
    url: `${SEARCH_API_PREFIX}/v2/interests`,
    method: 'post',
    data: params,
    params,
  });

// 查询我的兴趣爱好
export const getInterests = (params?: PageParams): Promise<ApiResponse<Interest[]>> =>
  request({
    url: `${SEARCH_API_PREFIX}/v2/interests`,
    method: 'get',
    params,
  });

// 获取播放视频的授权签名
export interface MediaSignature {
  signature: string;
  [key: string]: unknown;
}

export const getMediasSignature = (
  params: Record<string, unknown>
): Promise<ApiResponse<MediaSignature>> =>
  request({
    url: `${MEDIA_API_PREFIX}/v2/medias/signature/play`,
    method: 'get',
    params,
  });

// ============================================================
//  优惠券相关
// ============================================================

/** 优惠券 */
export interface Coupon {
  id: number;
  /** 折扣类型：1=每满减 2=折扣 3=无门槛 4=满减 */
  discountType: number;
  /** 门槛金额（单位：分） */
  thresholdAmount: number;
  /** 优惠值（分，或折扣值） */
  discountValue: number;
  /** 最大优惠金额（单位：分） */
  maxDiscountAmount: number;
  [key: string]: unknown;
}

/** 优惠券查询参数 */
export interface CouponListParams extends PageParams {
  /** 状态：可领 / 已领 / 已用等，由后端定义 */
  status?: number;
}

// 折扣类型枚举
const PER_PRICE_DISCOUNT = 1;
const RATE_DISCOUNT = 2;
const NO_THRESHOLD = 3;
const PRICE_DISCOUNT = 4;

/** 格式化优惠券规则文案 */
export const formatRule = (d: Pick<Coupon, 'discountType' | 'thresholdAmount' | 'discountValue' | 'maxDiscountAmount'>): string => {
  let rule = '';
  switch (d.discountType) {
    case PER_PRICE_DISCOUNT:
      rule = `每满${d.thresholdAmount / 100}元减${d.discountValue / 100}元，不超过${d.maxDiscountAmount / 100}元`;
      break;
    case PRICE_DISCOUNT:
      rule = `满${d.thresholdAmount / 100}元减${d.discountValue / 100}元`;
      break;
    case NO_THRESHOLD:
      rule = `无门槛抵扣${d.discountValue / 100}元`;
      break;
    case RATE_DISCOUNT:
      rule = `满${d.thresholdAmount / 100}元打${d.discountValue / 10}折，不超过${d.maxDiscountAmount / 100}元`;
      break;
  }
  return rule;
};

// 可领优惠券（超值优惠券）
export const getCollectableCoupon = (params: CouponListParams): Promise<ApiResponse<Coupon[]>> =>
  request({
    url: `${PROMOTION_API_PREFIX}/v2/coupons/list`,
    method: 'get',
    params,
  });

// 我的优惠券（近一年）
export const getMyCoupon = (params: CouponListParams): Promise<ApiResponse<Coupon[]>> =>
  request({
    url: `${PROMOTION_API_PREFIX}/v2/user-coupons/page`,
    method: 'get',
    params,
  });

// 优惠券领取
export const getCoupon = (params: IdParams): Promise<ApiResponse<null>> =>
  request({
    url: `${PROMOTION_API_PREFIX}/v2/user-coupons/${params.id}/receive`,
    method: 'post',
  });

// 兑换码兑换优惠券
export interface ExchangeCouponData {
  code: string;
}

export const exchangeCoupon = (data: ExchangeCouponData): Promise<ApiResponse<null>> =>
  request({
    url: `${PROMOTION_API_PREFIX}/v2/user-coupons/${data.code}/exchange`,
    method: 'post',
  });

// ============================================================
//  课程表管理接口
// ============================================================

/** 课程表 / 正在学习的课程 */
export interface Lesson {
  id: number;
  courseId: number;
  courseName: string;
  cover?: string;
  progress?: number;
  [key: string]: unknown;
}

/** 我的学习计划 */
export interface MyPlan {
  id: number;
  name: string;
  [key: string]: unknown;
}

// 查询我的课程表
export const getMylessons = (): Promise<ApiResponse<Lesson[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/page`,
    method: 'get',
  });

// 查询我正在学习的课程
export const getMyLearning = (): Promise<ApiResponse<Lesson[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/now`,
    method: 'get',
  });

// 查询我的学习计划
export const getMyPlan = (): Promise<ApiResponse<MyPlan[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/plans`,
    method: 'get',
  });

// 报名免费课程
export const signUp = (courseId: number | string): Promise<ApiResponse<null>> =>
  request({
    url: `${TRADE_API_PREFIX}/v2/orders/freeCourse/${courseId}`,
    method: 'post',
  });

// 将指定课程从课程表移除
export const delMyClass = (courseId: number | string): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/${courseId}`,
    method: 'delete',
  });

// 创建学习计划
export interface CreatePlanParams {
  name: string;
  courseIds?: Array<number | string>;
  [key: string]: unknown;
}

export const creatPlans = (params: CreatePlanParams): Promise<ApiResponse<MyPlan>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/lessons/plans`,
    method: 'post',
    data: params,
  });

// ============================================================
//  考试相关
// ============================================================

/** 考试记录列表项 */
export interface ExamRecord {
  id: number;
  examName: string;
  score?: number;
  createdAt?: string;
  [key: string]: unknown;
}

/** 考试记录详情 */
export interface ExamRecordDetail extends ExamRecord {
  questions?: unknown[];
  [key: string]: unknown;
}

// 分页查询我的考试记录
export const getExamList = (params: PageParams): Promise<ApiResponse<ExamRecord[]>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exams/page`,
    method: 'get',
    params,
  });

// 查询我的考试记录详情
export const getExamDetails = (id: number | string): Promise<ApiResponse<ExamRecordDetail>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exams/${id}`,
    method: 'get',
  });

// 提交考试答案，考试或测试提交时需要保存答案信息
export interface SubmitExamRecordsParams {
  recordId: number | string;
  answers: unknown[];
  [key: string]: unknown;
}

export const submitExamRecords = (
  params: SubmitExamRecordsParams
): Promise<ApiResponse<null>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exam-records/details`,
    method: 'post',
    data: params,
  });

// 新增考试记录，考试或测试开始时需要保存基本信息，返回记录id
export interface AddExamRecordsParams {
  examId: number | string;
  [key: string]: unknown;
}

export const addExamRecords = (
  params: AddExamRecordsParams
): Promise<ApiResponse<{ id: number }>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exam-records`,
    method: 'post',
    data: params,
  });

// ============================================================
//  学习记录
// ============================================================

/** 学习记录 */
export interface LearningLog {
  lessonId: number;
  progress?: number;
  [key: string]: unknown;
}

// 查询我的某个课程表的学习记录
export const getLearningLog = (
  lessonId: number | string
): Promise<ApiResponse<LearningLog>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/learning-records/lessons/${lessonId}`,
    method: 'get',
  });

// 新增学习记录，在学习某小节时提交
export interface AddPlayLogParams {
  lessonId: number | string;
  [key: string]: unknown;
}

export const addPlayLog = (params: AddPlayLogParams): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/learning-records`,
    method: 'post',
    data: params,
  });

// ============================================================
//  积分相关
// ============================================================

/** 签到记录 */
export interface SignRecord {
  id: number;
  points: number;
  date: string;
  [key: string]: unknown;
}

/** 今日积分 */
export interface TodayPoints {
  points: number;
  [key: string]: unknown;
}

/** 赛季 */
export interface Season {
  id: number;
  name: string;
  [key: string]: unknown;
}

// 签到打卡功能，返回本次签到的积分值
export const pointsSign = (
  params?: Record<string, unknown>
): Promise<ApiResponse<{ points: number }>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/sign-records`,
    method: 'post',
    data: params,
  });

// 获取签到记录
export const getSignRecords = (): Promise<ApiResponse<SignRecord[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/sign-records`,
    method: 'get',
  });

// 获取今日积分
export const getTodayPoints = (): Promise<ApiResponse<TodayPoints>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/points/today`,
    method: 'get',
  });

// 查询指定赛季信息
export const getSeasons = (params?: PageParams): Promise<ApiResponse<Season[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/boards`,
    method: 'get',
    params,
  });

// 查询赛季信息列表
export const getSelectOptions = (params?: PageParams): Promise<ApiResponse<Season[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/boards/seasons/list`,
    method: 'get',
    params,
  });
