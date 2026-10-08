// 笔记相关接口
import request from '@/utils/request';
import type { ApiResponse } from '@/utils/request';
import { LEARNING_API_PREFIX } from './prefix';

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
//  笔记实体 & 参数
// ============================================================

/** 笔记 */
export interface Note {
  id: number;
  /** 笔记内容 */
  content: string;
  /** 关联的课程 id */
  courseId?: number;
  /** 关联的小节 id */
  lessonId?: number;
  /** 是否被采集 */
  gathered?: boolean;
  /** 是否已点赞 */
  liked?: boolean;
  /** 点赞数 */
  likeCount?: number;
  /** 采集数 */
  gatherCount?: number;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

/** 新增笔记参数 */
export interface AddNoteParams {
  content: string;
  courseId?: Id;
  lessonId?: Id;
  [key: string]: unknown;
}

/** 更新笔记参数（必须带 id） */
export interface UpdateNoteParams {
  id: Id;
  content?: string;
  [key: string]: unknown;
}

/** 笔记列表查询参数 */
export interface NoteListParams extends PageParams {
  courseId?: Id;
  lessonId?: Id;
  [key: string]: unknown;
}

// ============================================================
//  接口
// ============================================================

// 新增笔记
export const addNotes = (params: AddNoteParams): Promise<ApiResponse<Note>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes`,
    method: 'post',
    data: params,
  });

// 全部笔记
export const getAllNotes = (params: NoteListParams): Promise<ApiResponse<Note[]>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/page`,
    method: 'get',
    params,
  });

// 采集笔记（对笔记本身进行采集）
export const collectionNotes = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/${id}`,
    method: 'post',
  });

// 更新笔记
export const updateNotes = (data: UpdateNoteParams): Promise<ApiResponse<Note>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/${data.id}`,
    method: 'put',
    data,
  });

// 删除笔记
export const delNote = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/${id}`,
    method: 'delete',
  });

// 采集笔记（gathers 接口）
export const notesGathers = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/gathers/${id}`,
    method: 'post',
  });

// 取消采集笔记
export const unNotesGathers = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/notes/gathers/${id}`,
    method: 'delete',
  });

// 笔记点赞
export const likeed = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/note/${id}`,
    method: 'post',
  });

// 取消笔记点赞
export const unLikeed = (id: Id): Promise<ApiResponse<null>> =>
  request({
    url: `${LEARNING_API_PREFIX}/v2/note/${id}`,
    method: 'delete',
  });
