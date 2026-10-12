/**
 * 课程详情页用到的数据类型。
 *
 * 字段名以 TJ_Project_Api 的 VO 为准（不要凭老前端猜）：
 *   - 课程基础信息 → tj-course `CourseBaseInfoVO`
 *   - 讲师        → tj-course `CourseTeacherVO`
 *   - 课程目录    → tj-course `CataVO`
 *   - 章节筛选栏  → tj-course `CataSimpleInfoVO`
 *   - 问答        → tj-learning `QuestionVO`
 *   - 笔记        → tj-learning `NoteVO`
 *   - 分页结果    → tj-common `PageDTO<T>`（total / pages / list）
 *
 * ⚠️ 后端 `Fastjson2Config` **保留**了 `BrowserCompatible`：雪花 id（各种 id、userId、authorId）
 * 到前端是**字符串**，小数字（`PageDTO.total` 等）才是 JSON 数字，所以 id 一律用 `Id`
 * 且不要数值化；判断归属请用 `sameId`（`===` 会误判 string 与 number）。
 * 只有 `CataSimpleInfoVO.index` 之类的「展示用序号」本来就是字符串。
 */
import type { Id } from '@/api/types'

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

// ===== 课程详情 =====
export interface CourseDetail {
  id: Id
  name: string
  coverUrl: string
  /** 课程分类名称，形如 "后端开发/Java/Spring" */
  cateNames?: string
  /** 课时总数量（去掉章、测试） */
  cataTotalNum: number
  /** 有效期（月），超过 99 视为永久有效 */
  validDuration: number
  /** 价格，单位：分；0 表示免费 */
  price: number
  /** 评分，0~100 */
  score: number
  /** 评价人数；注意后端 CourseBaseInfoVO 并未返回该字段，JSON-LD 里会退回 1 */
  evaluationNum?: number
  /** 课程介绍（对应 CourseBaseInfoVO.introduce） */
  introduce?: string
  /** 适学人群（对应 CourseBaseInfoVO.usePeople） */
  usePeople?: string
  /** 课程详情长文本（对应 CourseBaseInfoVO.detail） */
  detail?: string
  /** 是否免费（对应 CourseBaseInfoVO.free） */
  free?: boolean
}

// ===== 讲师 =====
export interface Teacher {
  /** 老师课程关系 id */
  id: Id
  name: string
  /** 头像 */
  icon?: string
  /** 形象照 */
  photo?: string
  /** 讲师介绍 */
  introduce?: string
  /** 职位 */
  job?: string
  /** 用户端是否展示；后端未返回时按「展示」处理（对应 CourseTeacherVO.isShow） */
  isShow?: boolean
}

/** 幻灯片分组：每页最多 2 个讲师 */
export type TeacherSlide = Teacher[]

// ===== 课程目录 =====
export interface SectionItem {
  id: Id
  name: string
  /** 序号：CataVO.index 是数字，CataSimpleInfoVO.index 是 "1-1" 这样的字符串 */
  index?: number | string
  /** 目录类型：1 章，2 节，3 测试 */
  type?: number
  /** 视频总时长，单位秒 */
  mediaDuration?: number
  /** 是否支持免费试看 */
  trailer?: boolean
  /** 是否已学完 */
  finished?: boolean
  /** 题目数量（>0 表示该小节带练习） */
  subjectNum?: number
}

export interface ChapterItem {
  id: Id
  name: string
  /** 章序号 */
  index?: number
  /** 本章视频总时长，单位秒 */
  mediaDuration?: number
  /** 章下的小节/测试；接口异常时可能缺失，模板里统一按 [] 处理 */
  sections?: SectionItem[]
}

// ===== 章节筛选栏（AskChapterItems 用） =====
export interface ChapterFilter {
  /** 小节 id；「全部」项用空串或 'all' 这类哨兵值 */
  id: Id
  /** 展示文案，形如 "1-1" */
  index?: string
  name?: string
}

// ===== 问答列表项（对应 QuestionVO） =====
export interface AskRecord {
  id: Id
  title: string
  description?: string
  answerTimes?: number
  createTime?: string
  anonymity?: boolean
  userId?: Id
  userName?: string
  userIcon?: string
  latestReplyContent?: string
  latestReplyUser?: string
}

// ===== 笔记列表项（对应 NoteVO） =====
export interface NoteRecord {
  id: Id
  content: string
  noteMoment?: number
  isPrivate?: boolean
  isGathered?: boolean
  authorId?: Id
  authorName?: string
  authorIcon?: string
  createTime?: string
  /**
   * 点赞态与点赞数。
   *
   * 两个字段都由后端 `NoteVO` 带出来（分页接口会填）：
   * - `liked` 来源是 tj-remark 的点赞记录（gRPC `IsBizLiked`）；
   * - `likedTimes` 来源是 remark 的 `GetLikedTimes` —— 它实时查点赞集合的基数（SCARD），
   *   所以是**真实值**而不是缓存；出参统一非 null（查不到按 0 填）。
   *
   * 页面还会用 `getLikedNoteIds` 批量校正一次 `liked`，保证状态与 remark 一致。
   */
  liked?: boolean
  likedTimes?: number
}

// ===== 学习进度 =====
export interface CourseLearning {
  courseId: Id
  finishedSection: number
  totalSection: number
  progress: number
}

// ===== 顶部 tab =====
export interface TableBarItem {
  id: number
  name: string
}

// ===== 静态数据：常见问题 =====
export interface FaqItem {
  ask: string
  answer: string
}

// ===== 静态数据：猜你喜欢 =====
export interface LikeCardItem {
  id: Id
  name: string
  coverUrl: string
  duration: number
  sections: number
  sold: number
  price: number
  teacher: string
}

// ===== 路由参数 =====
export interface CourseDetailQuery {
  id: string
}

// ===== 加入购物车参数 =====
export interface AddCartParams {
  courseId: Id
}

// ===== store 中缓存的学习数据 =====
export interface LearningDataCache {
  classDetailsData: CourseDetail | Record<string, never>
  teacherData: Teacher[]
  planData: CourseLearning | null
}
