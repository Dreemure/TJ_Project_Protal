export interface ApiResponse<T> {
  code: number
  data: T
  msg?: string
}

// ===== 发布 / 编辑问题 =====

// 路由 query
export interface AskRouteQuery {
  id: string           // 课程 id
  type?: 'add' | 'edit'
  queryId?: string     // 编辑模式下的问题 id
}

// 章节级联选项
export interface SectionOption {
  value: number
  label: string
}

export interface ChapterOption {
  value: number
  label: string
  children: SectionOption[]
}

// 后端返回的章节原始结构
export interface RawSection {
  id: number
  name: string
}

export interface RawChapter {
  id: number
  name: string
  sections: RawSection[]
}

// 提交问题表单
export interface AskForm {
  courseId: string
  chapterId: string | number
  sectionId: string | number
  title: string
  anonymity: boolean
  description: string
  id?: number          // 编辑模式才有
}

// 问题详情（编辑时回显）
export interface AskDetail {
  id: number
  courseId: string
  chapterId: string | number
  sectionId: string | number
  title: string
  anonymity: boolean
  description: string
}
