<script setup lang="ts">
/**
 * 我的考试 - 记录表格（迁移自 tj-protal/src/pages/personal/components/ExamTable.vue）。
 *
 * 老项目是 el-table，这里换成 PrimeVue DataTable；md 以下换卡片列表。
 *
 * 修复的老项目 bug：
 *   1. 查看详情跳的是 `myExamdetails`（小写 d），路由匹配不到，必然 404；
 *      本项目按路由契约跳 `/personal/myExamDetails`。
 *   2. 老项目把整行 `query: scope.row` 塞进 URL，行里的冗余字段全进了地址栏；
 *      这里按 docs/migration-conventions.md 第 8 节的参数契约只带必要字段。
 */
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import { useRouter } from 'vue-router'

import { EXAM_RECORD_STATUS } from '@/api/subject'
import type { ExamItem } from '../types/myExam'

/** 考试行 = 后端 `ExamRecordVO`（字段全部可选，缺字段时模板按 -- / 0 渲染） */
type ExamRow = Partial<ExamItem>

withDefaults(
  defineProps<{
    data?: ExamRow[]
  }>(),
  {
    data: () => [],
  },
)

const router = useRouter()

/** PrimeVue 插槽给的单元格数据是 any，统一收窄成行类型再取字段，避免 any 扩散 */
const row = (value: unknown): ExamRow => value as ExamRow

const commitTimeOf = (value: ExamRow): string => value.commitTime || '--'
/** 类型：后端 `examType` 1 练习 / 2 考试 */
const typeOf = (value: ExamRow): string => (value.examType === 1 ? '练习' : '考试')

/** 批阅状态展示文案与颜色 */
const reviewStatusOf = (value: ExamRow): { label: string; cls: string } => {
  if (value.status === EXAM_RECORD_STATUS.PENDING_REVIEW) {
    return { label: '待批阅', cls: 'bg-[#FFF7E6] text-[#D97706]' }
  }
  if (value.status === EXAM_RECORD_STATUS.REVIEWED) {
    return { label: '已批阅', cls: 'bg-[#ECFDF5] text-success' }
  }
  return { label: '已出分', cls: 'bg-surface-3 text-ink-2' }
}

/** 分数展示：待批阅时标明当前仅含客观题得分 */
const scoreTextOf = (value: ExamRow): string => {
  const score = value.score ?? 0
  if (value.status === EXAM_RECORD_STATUS.PENDING_REVIEW) {
    return `${score}（客观题）`
  }
  return value.totalScore !== undefined ? `${score} / ${value.totalScore}` : String(score)
}

/** id 可用性判断：id 是 `Id`（可能是雪花号字符串），运行时仍可能给空串 / null */
const hasId = (id: unknown): boolean => id !== undefined && id !== null && id !== ''

/** 查看批阅：跳 /personal/myExamDetails，参数按路由契约传 */
const goDetails = (value: ExamRow): void => {
  if (!hasId(value.id)) return
  router.push({
    path: '/personal/myExamDetails',
    query: {
      id: String(value.id),
      courseName: value.courseName ?? '',
      sectionName: value.sectionName ?? '',
      duration: value.duration === undefined ? '' : String(value.duration),
      commitTime: value.commitTime ?? '',
      score: value.score === undefined ? '' : String(value.score),
    },
  })
}
</script>

<template>
  <div class="mt-20px border border-solid border-ink-5 max-md:border-none">
    <!-- 桌面：表格 -->
    <DataTable :value="data" class="w-full max-md:hidden">
      <Column header="课程">
        <template #body="{ data: cell }">
          <div>{{ row(cell).courseName }}</div>
        </template>
      </Column>
      <Column header="章节" style="min-width: 160px">
        <template #body="{ data: cell }">
          <div>{{ row(cell).sectionName || '--' }}</div>
        </template>
      </Column>
      <Column header="考试时间" style="width: 180px">
        <template #body="{ data: cell }">
          <div>{{ commitTimeOf(row(cell)) }}</div>
        </template>
      </Column>
      <Column header="类型" style="width: 90px">
        <template #body="{ data: cell }">
          <div>{{ typeOf(row(cell)) }}</div>
        </template>
      </Column>
      <Column header="批阅状态" style="width: 100px">
        <template #body="{ data: cell }">
          <span
            class="inline-block rounded-2px px-8px py-2px ft-12"
            :class="reviewStatusOf(row(cell)).cls"
          >
            {{ reviewStatusOf(row(cell)).label }}
          </span>
        </template>
      </Column>
      <Column header="分数" style="width: 120px">
        <template #body="{ data: cell }">
          <div>{{ scoreTextOf(row(cell)) }}</div>
        </template>
      </Column>
      <Column header="操作" style="width: 100px">
        <template #body="{ data: cell }">
          <div class="font-bt1" @click="goDetails(row(cell))">查看</div>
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
        <div class="ft-cl-des">章节：{{ item.sectionName || '--' }}</div>
        <div class="ft-cl-des">考试时间：{{ commitTimeOf(item) }}</div>
        <div class="ft-cl-des">类型：{{ typeOf(item) }}</div>
        <div class="ft-cl-des">
          批阅状态：
          <span
            class="inline-block rounded-2px px-6px py-1px ft-12"
            :class="reviewStatusOf(item).cls"
          >
            {{ reviewStatusOf(item).label }}
          </span>
        </div>
        <div class="ft-cl-des">分数：{{ scoreTextOf(item) }}</div>
        <div class="font-bt1 mt-8px" @click="goDetails(item)">查看</div>
      </div>
    </div>
  </div>
</template>
