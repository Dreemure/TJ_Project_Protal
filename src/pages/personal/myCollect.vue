<script setup lang="ts">
/**
 * 我的收藏（迁移自 tj-protal/src/pages/personal/myCollect.vue）。
 *
 * 老项目这一页只有一句「功能研发中, 敬请期待！！」，本次按迁移要求补全为：
 * 收藏列表（分页）+ 空状态 + 取消收藏。
 *
 * 数据来源是后端 `tj-remark` 的 `CollectRecordController`（`src/api/collect.ts`）：
 *   - 列表：`getCollectPage({ pageNo, pageSize, bizType: 'COURSE' })` → `PageDTO<CollectVO>`；
 *   - 取消收藏：`collectOrCancel({ bizId, bizType: 'COURSE', collected: false })`。
 * 列表用于渲染，交给 `useRequest`（翻页走 `refreshDeps`）；取消收藏是动作类请求，直接调用接口。
 *
 * 两个后端事实决定了模板的兜底写法：
 *   1. `CollectVO` 的 `title` / `coverUrl` 是后端跨服务（tj-course）现查补上的，
 *      **查不到时字段缺失**（fastjson2 默认不输出 null），所以标题要兜底、封面缺失时给占位块；
 *   2. 课程 id 是 `bizId`（`id` 是收藏记录 id），跳详情与取消收藏都用 `bizId`。
 */
import Paginator from 'primevue/paginator'
import type { PageState } from 'primevue/paginator'
import { computed, reactive, ref } from 'vue'

import { useRequest } from 'vue-hooks-plus'

import { COLLECT_BIZ_TYPE, collectOrCancel, getCollectPage } from '@/api/collect'
import type { CollectVO } from '@/api/collect'
import { sameId, unwrapData } from '@/api/types'
import type { Id, PageDTO } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import CourseCover from '@/components/CourseCover.vue'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import { PERSONAL_SEO } from './seo'
import type { CollectItem, PageParams } from './types/myCollect'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myCollect

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

/** 分页参数：后端 `PageQuery` 用的是 `pageNo` / `pageSize` */
const params = reactive<PageParams>({ pageNo: 1, pageSize: 10 })

/**
 * 收藏列表。
 *
 * 失败时 `onError` 把 data 清回 undefined，页面走 Empty 空状态（后端不可用不白屏）；
 * `refreshDeps` 让翻页 / 改每页条数自动重取。
 */
const { data, loading, refresh, mutate } = useRequest(
  () => getCollectPage({ ...params, bizType: COLLECT_BIZ_TYPE.COURSE }),
  {
    // 分页返回是 `PageDTO<CollectVO>`；显式实例化泛型以打断
    // options → onError → mutate → useRequest 返回类型的循环推断（见 docs/typescript-native-bridge.md 第 4 节）
    formatResult: unwrapData<PageDTO<CollectVO>>,
    refreshDeps: [() => params.pageNo, () => params.pageSize],
    onError: () => mutate(undefined),
  },
)

/** 当前页收藏；`data` 首屏是 undefined，用空数组兜底 */
const list = computed<CollectItem[]>(() => data.value?.list ?? [])
const total = computed<number>(() => data.value?.total ?? 0)

const onPage = (event: PageState): void => {
  params.pageNo = event.page + 1
  params.pageSize = event.rows
}

/** 标题：后端跨服务取不到课程时会缺失该字段，兜底成文案而不是渲染出 undefined */
const titleOf = (item: CollectItem): string => item.title || '未命名课程'

const courseLink = (item: CollectItem) => ({
  path: '/classDetails',
  query: { id: String(item.bizId) },
})

/** 取消收藏：先确认再执行，与老项目「删除类操作必确认」的习惯一致 */
const cancelCollect = (item: CollectItem): void => {
  getConfirm()?.require({
    message: `确认取消收藏《${titleOf(item)}》吗？`,
    header: '取消收藏',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '确认',
    rejectLabel: '取消',
    accept: () => {
      void cancelCollectAction(item)
    },
    reject: () => {},
  })
}

/** 正在取消的收藏记录 id：充当提交标志，避免同一行被重复点（可能是字符串，所以用 Id） */
const cancellingId = ref<Id>()

/**
 * 取消收藏动作：后端同一个 POST 由 `collected: false` 表达取消，成功后重新拉列表。
 * 动作类请求直接调用接口即可，不套 `useRequest` / `useLockFn`（后者是整组件一把锁）。
 */
const cancelCollectAction = async (item: CollectItem): Promise<void> => {
  if (sameId(cancellingId.value, item.id)) return
  cancellingId.value = item.id
  try {
    await collectOrCancel({
      bizId: item.bizId,
      bizType: COLLECT_BIZ_TYPE.COURSE,
      collected: false,
    })

    getToast()?.add({ severity: 'success', summary: '已取消收藏', life: 3000 })

    // 删掉当前页最后一条时回退一页，避免停在空白页（改 pageNo 会触发 refreshDeps 重取）
    const lastItemOnPage = list.value.length === 1
    if (lastItemOnPage && params.pageNo > 1) {
      params.pageNo -= 1
    } else {
      await refresh()
    }
  } catch {
    // 拦截器已统一 toast
  } finally {
    cancellingId.value = undefined
  }
}
</script>

<template>
  <div id="personal_MyCollect">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <CardsTitle class="marg-bt-20" title="我的收藏" />

      <SkeletonList v-if="loading" variant="card" :count="4" />
      <div v-else-if="list.length === 0" class="py-40px">
        <Empty desc="还没有收藏任何课程" />
      </div>

      <template v-else>
        <div
          v-for="item in list"
          :key="item.id"
          class="collection-row flex items-center gap-16px py-16px max-md:(flex-col items-stretch)"
        >
          <RouterLink
            :to="courseLink(item)"
            class="block aspect-video w-180px shrink-0 max-md:w-full"
            :aria-label="titleOf(item)"
          >
            <CourseCover :src="item.coverUrl" lazy class="h-full w-full rounded-8px" />
          </RouterLink>
          <div class="min-w-0 flex-1 ft-14 leading-28px">
            <div class="break-words ft-16 ft-wt-500">{{ titleOf(item) }}</div>
            <div class="ft-cl-des">收藏时间：{{ item.createTime || '--' }}</div>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-10px">
            <RouterLink :to="courseLink(item)" class="bt bt-round w-90px!">查看课程</RouterLink>
            <button
              type="button"
              class="bt-grey1 bt-round w-90px! border-none"
              :disabled="sameId(cancellingId, item.id)"
              @click="cancelCollect(item)"
            >
              取消收藏
            </button>
          </div>
        </div>

        <div v-if="total > 0" class="flex justify-center pd-tp-20">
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

<style lang="scss" scoped>
.collection-row + .collection-row {
  border-top: 1px solid var(--color-background2);
}
</style>
