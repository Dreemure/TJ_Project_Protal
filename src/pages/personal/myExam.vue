<script setup lang="ts">
/**
 * 我的考试（迁移自 tj-protal/src/pages/personal/myExam.vue）。
 *
 * 老项目是 `el-pagination` + `el-table`，这里换成 PrimeVue `Paginator` + `DataTable`
 * （表格本体在 ./components/ExamTable.vue，窄屏自动改卡片列表）。
 *
 * 迁移要点：
 *   1. 老接口分页参数是 `{ pageNo, pageSize }`（1 起），PrimeVue Paginator 的 `page` 是 0 起，
 *      转换集中在 `onPage` 里；
 *   2. 老项目 `myExamData` 初始为 null，模板靠 `!= null` 判断，接口失败时整页空白；
 *      这里改成空数组 + Empty 兜底，后端不可用时也有明确的空状态。
 *
 * 重构（vue-hooks-plus）：请求交给 `useRequest` 管理（分页返回 `PageDTO<ExamRecordVO>`，
 * 解包后直接取 `list` / `total`），翻页 / 改每页条数用 `refreshDeps` 自动重跑；
 * 手写的 `loading` + try/catch/finally 已删除，`data` 为 undefined 的兜底留在页面里。
 */
import Paginator from 'primevue/paginator'
import type { PageState } from 'primevue/paginator'
import { computed, reactive } from 'vue'
import { useRequest } from 'vue-hooks-plus'

import { getExamList } from '@/api/class'
import type { ExamRecordVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { PageDTO } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'

import CardsTitle from './components/CardsTitle.vue'
import ExamTable from './components/ExamTable.vue'
import { PERSONAL_SEO } from './seo'
import type { ExamItem, ExamPageParams } from './types/myExam'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myExam

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

/** 考试行：与 ExamTable.vue 的入参保持一致（字段全部可选） */
type ExamRow = Partial<ExamItem>

const params = reactive<ExamPageParams>({ pageNo: 1, pageSize: 10 })

const { data, loading, mutate } = useRequest(
  () => getExamList({ pageNo: params.pageNo, pageSize: params.pageSize }),
  {
    // 分页返回是 `PageDTO<ExamRecordVO>`；显式实例化泛型以打断
    // options → onError → mutate → useRequest 返回类型的循环推断（见 docs/typescript-native-bridge.md 第 4 节）
    formatResult: unwrapData<PageDTO<ExamRecordVO>>,
    // 翻页 / 改每页条数后自动重跑（会用最后一次的参数重新请求）
    refreshDeps: [() => params.pageNo, () => params.pageSize],
    // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时清空，页面走 Empty 空状态
    onError: () => mutate(undefined),
  },
)

const examList = computed<ExamRow[]>(() => data.value?.list ?? [])
const total = computed(() => Number(data.value?.total ?? 0))

/** Paginator 的 page 从 0 开始，老接口的 pageNo 从 1 开始 */
const onPage = (event: PageState): void => {
  params.pageNo = event.page + 1
  params.pageSize = event.rows
}
</script>

<template>
  <div id="personal_MyExam">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <CardsTitle class="marg-bt-20" title="我的考试" />

      <SkeletonList v-if="loading" variant="row" :count="5" />
      <div v-else-if="examList.length === 0" class="py-40px">
        <Empty desc="还没有考试记录" />
      </div>

      <template v-else>
        <ExamTable :data="examList" />
        <div class="flex justify-center pd-tp-30 max-md:pd-tp-20">
          <Paginator
            :first="(params.pageNo - 1) * params.pageSize"
            :rows="params.pageSize"
            :total-records="total"
            :rows-per-page-options="[10, 20, 50]"
            current-page-report-template="共 {totalRecords} 条"
            template="CurrentPageReport RowsPerPageDropdown PrevPageLink PageLinks NextPageLink JumpToPageInput"
            @page="onPage"
          />
        </div>
      </template>
    </div>
  </div>
</template>
