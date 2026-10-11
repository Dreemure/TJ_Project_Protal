<script setup lang="ts">
/**
 * 学习计划表格（迁移自 tj-protal/src/pages/personal/components/PlanTable.vue）。
 *
 * 老项目是 `el-table` + `height="247"`（固定高度内滚动），这里换成 PrimeVue `DataTable`
 * 的 `scrollable` + `scroll-height`；md 以下表格换成卡片列表，避免横向溢出。
 */
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import { useRouter } from 'vue-router'

import type { Id } from '@/api/types'

import type { PlanItem } from '../types/myClass'

/** 计划行 = 后端 `LearningPlanVO`（字段全部可选，缺字段时模板按 0 / -- 渲染） */
type PlanRow = Partial<PlanItem>

withDefaults(
  defineProps<{
    data?: PlanRow[]
  }>(),
  {
    data: () => [],
  },
)

const router = useRouter()

/** PrimeVue 插槽给的单元格数据是 any，统一收窄成行类型再取字段，避免 any 扩散 */
const row = (value: unknown): PlanRow => value as PlanRow

/** 去学习：老项目 /learning/index?id=xxx，本项目是 /learning?id=xxx（id 原样透传，别数值化） */
const goLearning = (courseId?: Id): void => {
  if (courseId === undefined || courseId === null) return
  router.push({ path: '/learning', query: { id: String(courseId) } })
}
</script>

<template>
  <div class="marg-bt-20 mt-30px border border-solid border-ink-5 max-md:border-none">
    <!-- 桌面：表格 -->
    <DataTable :value="data" scrollable scroll-height="247px" class="w-full max-md:hidden">
      <Column header="课程">
        <template #body="{ data: cell }">
          <div>{{ row(cell).courseName }}</div>
        </template>
      </Column>
      <Column header="本周进度" style="width: 100px">
        <template #body="{ data: cell }">
          <div>{{ row(cell).weekLearnedSections ?? 0 }}/{{ row(cell).weekFreq ?? 0 }}</div>
        </template>
      </Column>
      <Column header="课程进度" style="width: 100px">
        <template #body="{ data: cell }">
          <div>{{ row(cell).learnedSections ?? 0 }}/{{ row(cell).sections ?? 0 }}</div>
        </template>
      </Column>
      <Column header="学习时间" style="width: 180px">
        <template #body="{ data: cell }">
          <div>{{ row(cell).latestLearnTime || '--' }}</div>
        </template>
      </Column>
      <Column header="操作" style="width: 120px">
        <template #body="{ data: cell }">
          <div class="font-bt1" @click="goLearning(row(cell).courseId)">去学习</div>
        </template>
      </Column>
    </DataTable>

    <!-- 窄屏：卡片列表 -->
    <div class="hidden max-md:block">
      <div
        v-for="(item, index) in data"
        :key="item.id ?? index"
        class="border-b border-solid border-ink-5 py-12px last:border-b-0 ft-14"
      >
        <div class="ft-16 ft-wt-500">{{ item.courseName }}</div>
        <div class="ft-cl-des">
          本周进度：{{ item.weekLearnedSections ?? 0 }}/{{ item.weekFreq ?? 0 }}
        </div>
        <div class="ft-cl-des">
          课程进度：{{ item.learnedSections ?? 0 }}/{{ item.sections ?? 0 }}
        </div>
        <div class="ft-cl-des">学习时间：{{ item.latestLearnTime || '--' }}</div>
        <div class="font-bt1 mt-8px" @click="goLearning(item.courseId)">去学习</div>
      </div>
    </div>
  </div>
</template>
