<script setup lang="ts">
/**
 * 学霸天梯榜（迁移自 tj-protal/src/pages/personal/myIntegralRanking.vue）。
 *
 * 结构：面包屑 + 标题 + 左「本赛季榜」 + 右「历史榜（赛季下拉）」，两栏各自一张榜单。
 *
 * 迁移要点：
 *   1. `el-select` + `el-option` → PrimeVue `Select`（`:options` + `optionLabel` / `optionValue`），
 *      `change` 事件的载荷是 `SelectChangeEvent`（`{ originalEvent, value }`），不是裸值；
 *   2. 老项目用 `res.data[res.data.length - 1].id = 0` 把最后一项当「本赛季」，
 *      既改了接口返回对象，data 为 null 时又会抛错；这里改成 map 出新数组并且空值兜底；
 *   3. 赛季 0 表示本赛季：同时刷新左右两张榜单（老项目行为）。
 *
 * 请求处理：赛季下拉的数据用于渲染，交给 `useRequest`；榜单结果按请求参数写进左右两个 ref，
 * 不参与 hook 的渲染状态，所以直接调用接口。
 */
import Select from 'primevue/select'
import type { SelectChangeEvent } from 'primevue/select'
import { computed, onMounted, ref } from 'vue'
import { useRequest } from 'vue-hooks-plus'

import { getSeasons, getSelectOptions } from '@/api/class'
import type { PointsBoardSeasonVO } from '@/api/class'
import { sameId, unwrapData } from '@/api/types'
import type { ApiResponse, Id } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'

import BreadCrumb from './components/BreadCrumb.vue'
import CardsTitle from './components/CardsTitle.vue'
import IntegralRankTab from './components/IntegralRankTab.vue'
import { PERSONAL_SEO } from './seo'
import type { RankListResult, SeasonOption } from './types/integralRanking'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myIntegralRanking

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

/** 榜单为空时的兜底值（后端 `PointsBoardVO`：榜单在 `boardList`） */
const emptyRank = (): RankListResult => ({ boardList: [], rank: 0, points: 0 })

/** 本赛季榜 */
const currentSeasonsData = ref<RankListResult>(emptyRank())
/** 历史榜（下拉选中的赛季） */
const seasonsData = ref<RankListResult>(emptyRank())
const season = ref<Id>(0)

/**
 * 两张榜单共用同一个接口：
 *   - season 为「本赛季」哨兵 0 时左右一起刷新（老项目行为）；
 *   - 选了具体赛季只刷历史榜。
 * 所以结果按请求参数分发到两个 ref 上（拦截器已统一提示，失败时回到空榜单）。
 *
 * 赛季 id 也可能是雪花号（字符串），所以原样透传、用 sameId 与哨兵 0 比较，不做数值化。
 */
const getSeasonsData = async (value: Id): Promise<void> => {
  const isCurrent = sameId(value, 0)
  try {
    const res = await getSeasons({ season: value, pageNo: 1, pageSize: 10 })
    // 后端给的是榜单汇总对象 `PointsBoardVO`（rank / points / boardList）
    const data = unwrapData(res) ?? emptyRank()
    if (isCurrent) currentSeasonsData.value = data
    seasonsData.value = data
  } catch {
    // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时回到空榜单
    const data = emptyRank()
    if (isCurrent) currentSeasonsData.value = data
    seasonsData.value = data
  }
}

onMounted(() => {
  // 首次进入取本赛季
  void getSeasonsData(0)
})

/**
 * 历史赛季下拉：老项目约定「最后一项 = 本赛季（id 置 0）」，这里用 map 生成新数组，不改接口对象。
 *
 * 先声明 `mutateSeasonOptions` 再解构赋值：`onError` 里引用了同一次解构出来的 `mutate`，
 * 直接解构会让 options → onError → mutate → useRequest 返回类型形成循环推断，
 * tsgo 会把 data 推成 `{}`。前置声明（参数类型与实参 `undefined` 一致）即可打断循环。
 * `formatResult` 的入参显式标成 `ApiResponse<PointsBoardSeasonVO[]>`。
 */
let mutateSeasonOptions: (data?: SeasonOption[] | undefined) => void = () => {}
const { data: seasonOptionsResult, mutate: __mutateSeasonOptions } = useRequest(
  () => getSelectOptions(),
  {
    formatResult: (res: ApiResponse<PointsBoardSeasonVO[]>): SeasonOption[] => {
      const list = unwrapData(res) ?? []
      return list.map((item, index) => ({
        id: index === list.length - 1 ? 0 : item.id,
        name: item.name,
      }))
    },
    // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时下拉为空
    onError: () => mutateSeasonOptions(undefined),
  },
)
mutateSeasonOptions = __mutateSeasonOptions

const seasonOptions = computed<SeasonOption[]>(() => seasonOptionsResult.value ?? [])

const selectHandle = (event: SelectChangeEvent): void => {
  // 赛季 id 可能是雪花号（字符串）：原样透传，不要 Number()（会截断）
  const value = event.value
  void getSeasonsData(typeof value === 'string' || typeof value === 'number' ? value : 0)
}
</script>

<template>
  <div id="personal_MyIntegralRanking">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <BreadCrumb title="我的积分" current="学霸天梯榜" />
      <CardsTitle class="border-b border-solid border-ink-5 pb-15px" title="学霸天梯榜" />

      <div class="fx-sb max-md:(flex-col gap-y-20px)">
        <div class="w-[calc(50%-15px)] max-md:w-full">
          <div class="marg-bt-15 mt-30px ft-16 ft-wt-600 leading-40px">本赛季榜</div>
          <IntegralRankTab :data="currentSeasonsData" />
        </div>

        <div class="w-[calc(50%-15px)] max-md:w-full">
          <div class="fx-sb marg-bt-15 mt-30px ft-16 ft-wt-600 leading-40px">
            <span>历史榜</span>
            <Select
              v-model="season"
              :options="seasonOptions"
              option-label="name"
              option-value="id"
              placeholder="选择赛季"
              class="w-160px"
              @change="selectHandle"
            />
          </div>
          <IntegralRankTab :data="seasonsData" />
        </div>
      </div>
    </div>
  </div>
</template>
