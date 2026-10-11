/**
 * 学霸天梯榜（`/personal/myIntegralRanking`）的数据类型。
 *
 * 榜单接口返回的是**汇总对象** `PointsBoardVO`（`rank` / `points` / `boardList`），
 * 条目字段是 `{ points, rank, name }`；赛季下拉是 `PointsBoardSeasonVO[]`。
 */
import type { PointsBoardItemVO, PointsBoardSeasonVO, PointsBoardVO } from '@/api/class'

/** 榜单条目（= 后端 `PointsBoardItemVO`） */
export type RankItem = PointsBoardItemVO

/** 榜单汇总（= 后端 `PointsBoardVO`） */
export type RankListResult = PointsBoardVO

/** 赛季下拉项（取 `PointsBoardSeasonVO` 里展示需要的两个字段） */
export type SeasonOption = Pick<PointsBoardSeasonVO, 'id' | 'name'>
