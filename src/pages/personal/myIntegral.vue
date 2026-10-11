<script setup lang="ts">
/**
 * 我的积分（迁移自 tj-protal/src/pages/personal/myIntegral.vue）。
 *
 * 结构：打卡日历（./components/Calendar.vue）+ 左侧「获取积分」明细 + 右侧「学霸天梯榜」。
 *
 * 迁移要点：
 *   1. 老项目 `access.value.map(n => ...)` 用 map 做副作用、`res.data.forEach` 在 data 为 null 时抛错，
 *      这里改成先建 Map 再遍历赋值，拉不到数据就保持 0；
 *   2. 老项目的 `console.log(3333, ...)` 调试输出不再保留；
 *   3. 「更多」按路由契约带 `rank` / `points` 跳 `/personal/myIntegralRanking`。
 *
 * 请求处理：天梯榜的数据用于渲染，交给 `useRequest`；今日积分只用来写回本地明细
 * （不参与模板 / computed），所以直接调用接口；签到按钮同样直接调用接口。
 *
 * 字段按后端 VO 取：榜单是 `PointsBoardVO`（汇总在 `boardList`，条目是 `{ points, rank, name }`），
 * 今日积分是 `PointsStatisticsVO[]`（`type` / `points` / `maxPoints`），
 * 签到结果是 `SignResultVO`（`signDays` / `signPoints` / `rewardPoints`）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'

import { getSeasons, getTodayPoints, pointsSign } from '@/api/class'
import { unwrapData } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import { getToast } from '@/utils/primevue-feedback'

import Calendar from './components/Calendar.vue'
import CardsTitle from './components/CardsTitle.vue'
import IntegralRankTab from './components/IntegralRankTab.vue'
import { PERSONAL_SEO } from './seo'
import type { AccessItem, SeasonsData } from './types/myIntegral'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myIntegral

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const router = useRouter()

/** 每日可获取积分的固定项，与老项目一致；`points` 由今日积分接口按 `type` 回填 */
const access = ref<AccessItem[]>([
  { type: '课程学习', points: 0, maxPoints: 50 },
  { type: '每日签到', points: 0, maxPoints: 2 },
  { type: '课程问答', points: 0, maxPoints: 20 },
  { type: '课程笔记', points: 0, maxPoints: 20 },
  { type: '课程评价', points: 0, maxPoints: 999 },
])

const emptySeasons = (): SeasonsData => ({ boardList: [], rank: 0, points: 0 })

// ---------------- 学霸天梯榜 ----------------
const { data: seasonsResult, mutate: mutateSeasons } = useRequest(
  () => getSeasons({ season: 0, pageNo: 1, pageSize: 10 }),
  {
    // 后端给的是榜单汇总对象 `PointsBoardVO`（rank / points / boardList）
    formatResult: unwrapData,
    // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时回到空榜单
    onError: () => mutateSeasons(undefined),
  },
)

const seasonsData = computed<SeasonsData>(() => seasonsResult.value ?? emptySeasons())

// ---------------- 今日积分 ----------------
/**
 * 今日积分：结果只用来写回 `access`，不参与模板 / computed 的渲染状态，所以直接调用接口
 * （拿到今日积分后写回 access 是老项目做法；拦截器已统一提示，失败时保持 0，页面照常渲染）。
 */
const getTodayPointsData = async (): Promise<void> => {
  try {
    const res = await getTodayPoints()
    const list = unwrapData(res) ?? []
    const pointsByType = new Map<string, number>()
    list.forEach((item) => {
      if (item.type !== undefined) pointsByType.set(item.type, Number(item.points ?? 0) || 0)
    })

    access.value.forEach((item) => {
      const points = pointsByType.get(item.type)
      if (points !== undefined) item.points = points
    })
  } catch {
    // 拦截器已统一提示，这里不做任何兜底（与原 catch 一致：保持 0）
  }
}

onMounted(() => {
  void getTodayPointsData()
})

// ---------------- 打卡 ----------------
/** 打卡动作交给接口，日历组件自身会做乐观标记（老项目同样如此） */
const pointsSignHandle = async (): Promise<void> => {
  try {
    await pointsSign()
    getToast()?.add({ severity: 'success', summary: '签到成功！', life: 3000 })
    // 重新拉今日积分（内部已兜底，失败时保持原值）
    await getTodayPointsData()
  } catch {
    // 拦截器已统一提示
  }
}

const goRanking = (): void => {
  router.push({
    path: '/personal/myIntegralRanking',
    query: {
      rank: String(seasonsData.value.rank ?? ''),
      points: String(seasonsData.value.points ?? ''),
    },
  })
}
</script>

<template>
  <div id="personal_MyIntegral">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <CardsTitle class="marg-bt-20" title="我的积分" />

      <!-- 打卡日历 -->
      <Calendar @points-sign="pointsSignHandle" />

      <div class="fx-sb max-md:(flex-col gap-y-20px)">
        <!-- 获取积分 -->
        <div class="w-[calc(50%-15px)] max-md:w-full">
          <div class="marg-bt-15 mt-30px ft-16 ft-wt-600 leading-40px">获取积分</div>
          <div class="border-l border-t border-solid border-ink-5">
            <div
              v-for="item in access"
              :key="item.type"
              class="fx-sb border-b border-r border-solid border-ink-5 px-30px py-35px ft-wt-600 leading-32px max-md:(px-15px py-15px)"
            >
              <span>{{ item.type }}</span>
              <span>{{ item.points }}/{{ item.maxPoints }}</span>
            </div>
          </div>
        </div>

        <!-- 学霸天梯榜 -->
        <div class="w-[calc(50%-15px)] max-md:w-full">
          <div class="fx-sb marg-bt-15 mt-30px ft-16 ft-wt-600 leading-40px">
            <span>学霸天梯榜</span>
            <span class="font-bt ft-14 ft-wt-400" @click="goRanking">更多 ></span>
          </div>
          <IntegralRankTab :data="seasonsData" />
        </div>
      </div>
    </div>
  </div>
</template>
