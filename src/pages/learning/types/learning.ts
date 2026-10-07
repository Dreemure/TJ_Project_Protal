export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 小节类型：1 视频，2 练习，3 考试 =====
export type SectionType = 1 | 2 | 3

// ===== 小节 =====
export interface SectionItem {
  id: number
  name: string
  type: SectionType
  moment: number              // 上次播放时间（秒）
  mediaDuration: number       // 视频总时长（秒）
  subjectNum?: number         // 题目数量，用于判断是否含练习
  hasTest?: boolean           // 前端派生字段
  latestSectionMoment?: number
}

// ===== 章 =====
export interface ChapterItem {
  id: number
  name: string
  sections: SectionItem[]
}

// ===== 学习页课程详情 =====
export interface LearningClassDetail {
  id: number
  name: string
  coverUrl: string
  teacherName: string
  lessonId: number            // 学习记录 id
  latestSectionId: number     // 最近播放的小节 id
  latestSectionMoment: number
  latestSectionName: string
  chapters: ChapterItem[]
}

// ===== 当前播放数据（provide 共享） =====
export interface CurrentPlayData {
  courseId: string | number
  chapterId?: string | number
  lessonId?: number
  lastPlaySectionId: string | number
  prevSectionId: string | number
  sectionId: string | number
  sectionName: string
  nestSectionId: string | number
  moment: number              // 当前播放位置（秒）
  duration: number            // 总时长（秒）
  type: SectionType | ''
}

// ===== 视频签名 =====
export interface MediaSignature {
  fileId: string
  signature: string
}

// ===== 播放记录提交参数 =====
export interface PlayLogParams {
  lessonId: number
  sectionId: string | number
  moment: number
  duration: number
  sectionType: SectionType
  commitTime: string
}

// ===== 小节点击事件回参 =====
export interface PlayHandlePayload {
  item: SectionItem
  tp: string | number          // '1' 视频，'2'/'3' 练习/考试，'9' 返回视频，0 本章完
}

// ===== 考试信息 =====
export interface ExamInfo {
  sectionId: number
  type: 1 | 2                 // 1 练习，2 考试
  courseId: string | number
}

// ===== 顶部 tab =====
export interface TableBarItem {
  id: number
  name: string
}

// ===== 路由参数 =====
export interface LearningRouteQuery {
  id: string                  // 课程 id
  sectionId?: string          // 指定小节 id
}
