/**
 * 我的积分（`/personal/myIntegral`）的数据类型。
 *
 * 直接对齐后端 `PointsBoardVO` / `PointsBoardItemVO` / `PointsStatisticsVO`：
 *   - 榜单条目只有 `{ points, rank, name }`（没有 `userId` / `userName` / `userIcon`）；
 *   - 榜单汇总在 `boardList`（不是 `list`）；
 *   - 今日积分每项的字段是 `{ type, points, maxPoints }`。
 */
import type { PointsBoardItemVO, PointsBoardVO, PointsStatisticsVO } from '@/api/class'

/**
 * 「获取积分」表格行。
 *
 * 这是页面自己的展示模型（老项目里是写死的 5 项），
 * `type` / `points` / `maxPoints` 与后端 `PointsStatisticsVO` 同名，
 * 拉到今日积分后按 `type` 回填 `points`。
 */
export interface AccessItem {
  /** 获取积分方式，如「课程学习」「每日签到」 */
  type: string
  /** 今日已获取积分值 */
  points: number
  /** 单日积分上限 */
  maxPoints: number
}

/** 今日积分项（= 后端 `PointsStatisticsVO`） */
export type TodayPointsItem = PointsStatisticsVO

/** 学霸天梯榜条目（= 后端 `PointsBoardItemVO`） */
export type RankItem = PointsBoardItemVO

/** 榜单汇总（= 后端 `PointsBoardVO`：我的排名 / 我的积分 / 前 100 名） */
export type SeasonsData = PointsBoardVO
