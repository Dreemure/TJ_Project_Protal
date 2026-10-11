/**
 * 学习页用到的数据类型。
 *
 * 字段名以 TJ_Project_Api 的 VO 为准：
 *   - 课程+目录+进度 → tj-course `CourseAndSectionVO` / `ChapterVO` / `SectionVO`
 *   - 播放签名       → tj-media `VideoPlayVO`
 *   - 学习记录       → tj-learning `LearningRecordFormDTO`
 *   - 问答列表       → tj-learning `QuestionVO`
 *   - 笔记列表       → tj-learning `NoteVO`
 *
 * ⚠️ 后端 `Fastjson2Config` **保留**了 `BrowserCompatible`：雪花 id（小节 id、lessonId、
 * latestSectionId、userId…）到前端是**字符串**，小 id 是 JSON 数字，所以 id 一律用 `Id`
 * 且不要数值化（`Number()` 会把雪花号截断）；判断归属请用 `sameId`。
 */
import type { Id } from '@/api/types'
import type { ExamOption, ExamQuestionType } from '@/api/subject'

export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

/** 分页结果：对应后端 PageDTO<T> */
export interface PageResult<T> {
  total?: number
  pages?: number
  list?: T[]
}

// ===== 小节类型：2 视频（小节），3 考试（练习是挂在小节上的 hasTest） =====
export type SectionType = 1 | 2 | 3

// ===== 小节 =====
export interface SectionItem {
  id: Id
  name: string
  /** 小节序号 */
  index?: number
  type?: SectionType
  /** 上次播放时间（秒） */
  moment?: number
  /** 视频总时长（秒） */
  mediaDuration?: number
  /** 题目数量，用于判断是否含练习 */
  subjectNum?: number
  /** 是否包含小节测试（后端 SectionVO.getHasTest() 派生） */
  hasTest?: boolean
  /** 是否支持试看 */
  trailer?: boolean
  /** 是否已学完 */
  finished?: boolean
  /** 媒资 id */
  mediaId?: Id
}

// ===== 章 =====
export interface ChapterItem {
  id: Id
  name: string
  /** 章序号 */
  index?: number
  /** 本章视频总时长（秒） */
  mediaDuration?: number
  sections?: SectionItem[]
}

// ===== 学习页课程详情（对应 CourseAndSectionVO） =====
export interface LearningClassDetail {
  id: Id
  name: string
  coverUrl: string
  /** 课程章节数量 */
  sections?: number
  /** 教师头像 */
  teacherIcon?: string
  /** 教师名称 */
  teacherName: string
  /** 课表 id，提交学习记录时必填 */
  lessonId: Id
  /** 最近播放的小节 id */
  latestSectionId: Id
  /**
   * 最近播放的小节名称 / 播放位置。
   * 后端 CourseAndSectionVO 没有这两个字段，老项目也是在拿到 chapters 之后
   * 由前端算出来回填的，这里保持一致。
   */
  latestSectionName?: string
  latestSectionMoment?: number
  chapters: ChapterItem[]
}

// ===== 当前播放数据（provide / inject 共享） =====
export interface CurrentPlayData {
  courseId: Id
  /** 当前展开的章 id；未展开时为空（新增笔记的 chapterId 取自它） */
  chapterId?: Id
  /** 课表 id，为空表示免费试看（不记录播放进度） */
  lessonId?: Id
  /** 当前小节 id；未选中任何小节时为 0 */
  sectionId: Id
  sectionName: string
  /** 当前播放位置（秒） */
  moment: number
  /** 总时长（秒） */
  duration: number
  /** 小节类型：2 视频，3 考试 */
  type?: SectionType
}

// ===== 视频播放签名（对应 VideoPlayVO） =====
export interface MediaSignature {
  fileId?: string
  signature?: string
  /** 带鉴权参数的完整播放地址，直接用原生 video 播放 */
  mediaUrl?: string
}

// ===== 播放记录提交参数（对应 LearningRecordFormDTO） =====
export interface PlayLogParams {
  /** 1 视频，2 考试 */
  sectionType: 1 | 2
  lessonId: Id
  sectionId: Id
  duration: number
  moment: number
  commitTime: string
}

// ===== 小节点击事件回参 =====
export interface PlayHandlePayload {
  /** 被点击的小节；tp 为 0（本章学完）时没有小节 */
  item?: SectionItem
  /** '1' 视频，'2' 练习，'3' 考试，'9' 从练习返回视频，0 本章学完 */
  tp: string | number
}

// ===== 考试信息 =====
export interface ExamInfo {
  sectionId: Id
  /** 1 练习，2 考试 */
  type: 1 | 2
  courseId: Id
}

// ===== 练习 / 考试的题目（对应 tj-exam 的 ExamQuestionVO + 前端作答态） =====
/** 作答值：单选/多选是 1 起始的选项序号（多选为数组）、判断是布尔、主观题是文本 */
export type AnswerValue = string | number | boolean | Array<string | number>

export interface PracticeQuestion {
  id: Id
  /** 题干（后端字段名就是 name） */
  name: string
  /** 题型：1 单选，2 多选，3 不定项，4 判断，5 主观 */
  type: ExamQuestionType
  /**
   * 选项：后端 `ExamOptionVO` 是 `[{ key: 'A', content: '...' }]`，不是字符串数组。
   * 判断 / 主观题没有选项，后端返回空数组。
   */
  options: ExamOption[]
  /** 用户作答 */
  answers?: AnswerValue
  /** 分值 */
  score?: number
}

// ===== 顶部 tab =====
export interface TableBarItem {
  id: number
  name: string
}

// ===== 路由参数 =====
export interface LearningRouteQuery {
  id: string
  sectionId?: string
}
