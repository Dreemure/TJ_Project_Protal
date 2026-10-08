// 联系、考试等考题相关接口
import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import { EXAM_API_PREFIX } from './prefix';

// ============================================================
//  通用类型
// ============================================================

/** 通用 ID 参数 */
export type Id = number | string;

// ============================================================
//  题目 / 考试相关实体
// ============================================================

/** 选项 */
export interface ExamOption {
  /** 选项标识，如 'A' / 'B' / 'C' / 'D' */
  key: string;
  /** 选项内容 */
  content: string;
  [key: string]: unknown;
}

/** 题目类型：按后端定义补充（常见：1 单选、2 多选、3 判断、4 简答） */
export type QuestionType = 1 | 2 | 3 | 4;

/** 题目 */
export interface ExamQuestion {
  id: number;
  /** 题干 */
  content: string;
  type: QuestionType;
  options?: ExamOption[];
  /** 分值 */
  score?: number;
  [key: string]: unknown;
}

/** 获取练习入参：根据小节或测试 id */
export interface GetSubjectParams {
  /** 小节 id */
  lessonId?: Id;
  /** 测试 id */
  testId?: Id;
  [key: string]: unknown;
}

/** 获取练习返回 */
export interface GetSubjectResult {
  /** 考试/测试 id */
  examId: number;
  /** 题目列表 */
  questions: ExamQuestion[];
  [key: string]: unknown;
}

/** 单题作答 */
export interface ExamAnswer {
  questionId: number;
  /** 用户答案，多选用数组，单选/判断用字符串 */
  answer: string | string[];
  [key: string]: unknown;
}

/** 提交考试答案入参 */
export interface PostSubjectParams {
  /** 考试记录 id（开始考试时生成） */
  recordId?: Id;
  /** 考试 / 测试 id */
  examId?: Id;
  /** 作答列表 */
  answers: ExamAnswer[];
  [key: string]: unknown;
}

/** 提交考试答案返回 */
export interface PostSubjectResult {
  /** 本次得分 */
  score?: number;
  /** 是否通过 */
  passed?: boolean;
  [key: string]: unknown;
}

/** 新增考试记录入参（对应下方被注释掉的 startExamination） */
export interface StartExaminationParams {
  examId: Id;
  [key: string]: unknown;
}

/** 新增考试记录返回 */
export interface StartExaminationResult {
  /** 考试记录 id */
  id: number;
  [key: string]: unknown;
}

// ============================================================
//  接口
// ============================================================

// 根据小节或测试 id 获取练习
export const getSubject = (
  data: GetSubjectParams
): Promise<ApiResponse<GetSubjectResult>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exams`,
    method: 'POST',
    data,
  });

// 提交考试答案，考试或测试提交时需要保存答案信息
export const postSubject = (
  data: PostSubjectParams
): Promise<ApiResponse<PostSubjectResult>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exams/details`,
    method: 'post',
    data,
  });

// 新增考试记录，考试或测试开始时需要保存基本信息，返回记录 id
/*
export const startExamination = (
  data: StartExaminationParams
): Promise<ApiResponse<StartExaminationResult>> =>
  request({
    url: `${EXAM_API_PREFIX}/v2/exam-records`,
    method: 'post',
    data,
  });
*/
