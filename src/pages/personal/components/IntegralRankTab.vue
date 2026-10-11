<script setup lang="ts">
/**
 * 学霸天梯榜表格（迁移自 tj-protal/src/pages/personal/components/IntegralRankTab.vue）。
 *
 * 头部是「排名 / 姓名 / 积分」+「我」这一行，下面是榜单。
 * 榜单为空时用公共 Empty 兜底（老项目同样处理）。
 *
 * 条目字段对齐后端 `PointsBoardItemVO`：只有 `{ points, rank, name }`
 * （老前端读的 `userName` / `userIcon` / `userId` 后端不返回，会渲染成 `--`）。
 *
 * `type` 沿用老项目语义：true 表示表格处于固定高度容器里，最后一行保留底边框；
 * false（默认）时去掉最后一行的底边框，避免与外层容器边框叠成两条线。
 */
import { computed } from 'vue'

import rank1 from '@/assets/icon_rank1.png'
import rank2 from '@/assets/icon_rank2.png'
import rank3 from '@/assets/icon_rank3.png'
import Empty from '@/components/Empty.vue'

import type { RankItem } from '../types/myIntegral'

const RANK_ICONS = [rank1, rank2, rank3]

interface RankTabData {
  /** 当前用户排名 */
  rank?: number
  /** 当前用户积分 */
  points?: number
  /** 榜单列表（后端 `PointsBoardVO.boardList`） */
  boardList?: RankItem[]
}

const props = withDefaults(
  defineProps<{
    data?: RankTabData
    /** 见文件头说明 */
    type?: boolean
  }>(),
  {
    data: () => ({}),
    type: false,
  },
)

const rows = computed<RankItem[]>(() => props.data.boardList ?? [])

/** 行名次：后端给了 rank 就用它，缺失时按下标兜底 */
const rankOf = (item: RankItem, index: number): number => item.rank ?? index + 1

/** 前三名展示奖牌图，其余展示名次数字 */
const rankIcon = (num: number): string | null => (num <= 3 ? (RANK_ICONS[num - 1] ?? null) : null)
</script>

<template>
  <div class="border border-solid border-ink-5">
    <div
      class="flex items-center justify-between border-b border-solid border-ink-5 px-30px ft-wt-600 leading-60px max-md:px-12px"
    >
      <span class="w-40px text-center">排名</span>
      <span class="flex-1 text-center">姓名</span>
      <span class="w-40px text-center">积分</span>
    </div>

    <div
      class="flex items-center justify-between border-b border-solid border-ink-5 bg-[#ECF4FF] px-30px leading-40px text-main max-md:px-12px"
    >
      <span class="w-40px text-center">{{ data.rank || '--' }}</span>
      <span class="flex-1 text-center">我</span>
      <span class="w-40px text-center">{{ data.points || '--' }}</span>
    </div>

    <template v-if="rows.length > 0">
      <div
        v-for="(item, index) in rows"
        :key="index"
        class="flex items-center justify-between border-b border-solid border-ink-5 px-30px leading-40px max-md:px-12px"
        :class="!type && index === rows.length - 1 ? 'border-b-0' : ''"
      >
        <img
          v-if="rankIcon(rankOf(item, index))"
          :src="rankIcon(rankOf(item, index)) ?? ''"
          alt=""
          class="h-40px w-40px"
        />
        <span v-else class="w-40px text-center">{{ rankOf(item, index) }}</span>
        <span class="mx-10 min-w-0 flex-1 truncate text-center">{{ item.name || '--' }}</span>
        <span class="w-40px text-center">{{ item.points }}</span>
      </div>
    </template>

    <div v-else class="py-30px">
      <Empty />
    </div>
  </div>
</template>
