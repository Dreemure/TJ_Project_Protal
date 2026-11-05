/**
 * 全局组件共用的类型。
 *
 * 放在这里而不是 `src/pages/<页面>/types/`，是因为这些类型被
 * `src/components/*` 这类跨页面的公共组件使用。
 *
 * `CategoryNode` 描述的是接口返回的数据形状，真正的定义在 `@/api/types`，
 * 这里 re-export 给组件用（保持 `import type { CategoryNode } from './types'` 可用）。
 */
import type { Id } from '@/api/types'

export type { CategoryNode } from '@/api/types'

/**
 * 课程卡片数据（ClassCards 用）。
 *
 * 字段全部可选：老项目用 `Object` 传参，各页面拿到的课程结构并不完全一致
 * （首页/列表有讲师与销量，搜索页有节数，猜你喜欢复用 sections 当播放数），
 * 这里按「用到什么就声明什么」收敛，页面自己的 CourseCard 类型可直接传入。
 */
export interface CourseCardData {
  id?: Id
  /** 课程名；搜索页会带 <em> 高亮标签，故用 v-html 渲染 */
  name?: string
  coverUrl?: string
  /** 讲师 */
  teacher?: string
  /** 节数；like 形态下老项目复用该字段展示播放次数 */
  sections?: number
  /** 学习人数 */
  sold?: number
  /** 价格，单位：分；0 表示免费 */
  price?: number | string
  /** 课程评分，0 到 100，45 表示 4.5 星 */
  score?: number | string
}

/**
 * 优惠券数据（CouponCards 用）。
 *
 * 只需要渲染用到的字段，结算页 / 我的优惠券页的 CouponItem 都能直接传入；
 * rule 是后端格式化好的规则文案（见 `@/api/class` 的 formatRule）。
 */
export interface CouponCardData {
  id?: Id
  name?: string
  /** 折扣类型：1 每满减 / 2 折扣 / 3 无门槛 / 4 满减 / 5 折扣 */
  discountType?: number
  /** 面额（单位：分）或折扣值（10 倍，如 85 表示 8.5 折） */
  discountValue?: number
  /** 规则文案 */
  rule?: string
  /** 是否限定分类 / 课程 */
  specific?: boolean
  /** 有效天数；为 0 时用 termEndTime */
  termDays?: number
  /** 到期时间 */
  termEndTime?: string
}

/** 切换标签项（TableSwitchBar 用） */
export interface TableSwitchItem {
  id: number
  name: string
}

/**
 * 章节筛选项（AskChapterItems 用）。
 *
 * 老接口该字段名为 `index`，本项目 `@/api/classDetails` 的类型里叫 `name`，
 * 两个都兼容，组件取 `index ?? name` 展示。
 */
export interface ChapterFilterItem {
  /** 小节 id；老项目「全部」项的 id 是空字符串，所以类型里带 string */
  id: Id
  /** 老接口字段：展示文案 */
  index?: string
  /** 新接口字段：展示文案 */
  name?: string
}
