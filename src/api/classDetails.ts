// 课程详情页面接口
import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import { COURSE_API_PREFIX, LEARNING_API_PREFIX, REMARK_API_PREFIX } from './prefix';

// ============================================================
//  通用类型
// ============================================================

/** 通用 ID 参数 */
export type Id = number | string;

/** 通用分页参数 */
export interface PageParams {
  page?: number;
  pageSize?: number;
  [key: string]: unknown;
}

// ============================================================
//  课程详情
// ============================================================

/** 课程基本信息 */
export interface CourseBaseInfo {
  id: number;
  name: string;
  cover?: string;
  description?: string;
  price?: number;
  [key: string]: unknown;
}

/** 课程老师 */
export interface CourseTeacher {
  id: number;
  name: string;
  avatar?: string;
  title?: string;
  [key: string]: unknown;
}

/** 课程目录 / 章节 */
export interface CourseCatalog {
  id: number;
  name: string;
  children?: CourseCatalog[];
  [key: string]: unknown;
}

/** 课程小节 */
export interface CourseChapter {
  id: number;
  name: string;
  catalogId?: number;
  [key: string]: unknown;
}

// 课程分类 - 查询课程基本信息
export const getClassDetails = (id: Id): Promise<ApiResponse<CourseBaseInfo>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/baseInfo/${id}`,
    method: 'get',
  });

// 查询课程老师
export const getClassTeachers = (id: Id): Promise<ApiResponse<CourseTeacher[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/teachers/${id}`,
    method: 'get',
  });

// 查询课程目录
export const getClassList = (id: Id): Promise<ApiResponse<CourseCatalog[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/catas/${id}`,
    method: 'get',
  });

// 获取课程章节 下拉数据展示
export const getClassCourses = (id: Id): Promise<ApiResponse<CourseCatalog[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/catas/${id}`,
    method: 'get',
  });

// 获取课程小节 - 问答详情使用
export const getClassChapter = (id: Id): Promise<ApiResponse<CourseChapter[]>> =>
  request({
    url: `${COURSE_API_PREFIX}/v2/courses/catas/index/list/${id}`,
    method: 'get',
  });

// ============================================================
//  问答相关
// ============================================================

/** 问题 / 提问 */
export interface Question {
  id: number;
  title: string;
  content?: string;
  userId?: number;
  userName?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/** 问答列表查询参数 */
export interface QuestionListParams extends PageParams {
  courseId?: Id;
  catalogId?: Id;
  /** 问题状态：待回复 / 已回复等，由后端定义 */
  status?: number;
}

/** 新增提问参数 */
export interface PostQuestionParams {
  title: string;
  content: string;
  courseId?: Id;
  catalogId?: Id;
  [key: string]: unknown;
}

/** 编辑提问参数（在原内容基础上，需带 id） */
export interface PutQuestionParams {
  id: Id;
  title?: string;
  content?: string;
  [key: string]: unknown;
}

/** 回复 / 回答 */
export interface Reply {
  id: number;
  questionId: number;
  content: string;
  userId?: number;
  userName?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/** 回复列表查询参数 */
export interface ReplyListParams extends PageParams {
  questionId?: Id;
}

/** 新增回复参数 */
export interface PostAnswerParams {
  questionId: Id;
  content: string;
  [key: string]: unknown;
}

/** 点赞参数 */
export interface PutLikedParams {
  /** 点赞目标类型：如 question / reply */
  type: string;
  /** 目标 id */
  targetId: Id;
  [key: string]: unknown;
}

// 获取问答列表-全部
export const getAskList = (params: QuestionListParams): Promise<ApiResponse<Question[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/questions/page`,
    method: 'get',
    params,
  });

// 新增提问
export const postQuestions = (params: PostQuestionParams): Promise<ApiResponse<Question>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/questions`,
    method: 'post',
    data: params,
  });

// 获取问题详情
export const getQuestionsDetails = (id: Id): Promise<ApiResponse<Question>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/questions/${id}`,
    method: 'get',
  });

// 编辑提问
export const putQuestions = (params: PutQuestionParams): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/questions/${params.id}`,
    method: 'put',
    data: params, //
  });

// 删除提问
export const delQuestions = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/questions/${id}`,
    method: 'delete',
  });

// 回复
export const postAnswers = (params: PostAnswerParams): Promise<ApiResponse<Reply>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/replies`,
    method: 'post',
    data: params,
  });

// 分页查询回复、回答列表
export const getReply = (params: ReplyListParams): Promise<ApiResponse<Reply[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/replies/page`,
    method: 'get',
    params,
  });

// 点赞接口
export const putLiked = (params: PutLikedParams): Promise<ApiResponse<null>> =>
  request({
    url: `${REMARK_API_PREFIX}/v2/likes`,
    method: 'post',
    data: params,
  });
