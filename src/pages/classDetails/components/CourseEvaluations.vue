<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import Checkbox from 'primevue/checkbox'
import Rating from 'primevue/rating'
import Textarea from 'primevue/textarea'
import { useRequest } from 'vue-hooks-plus'

import {
  getEvaluationPage,
  getEvaluationSummary,
  getMyEvaluation,
  saveEvaluation,
  type CourseEvaluationSummaryVO,
  type CourseEvaluationVO,
} from '@/api/evaluation'
import { unwrapData, type Id, type PageDTO } from '@/api/types'
import { getToast } from '@/utils/primevue-feedback'

import EvaluationThread from './EvaluationThread.vue'

const props = defineProps<{ courseId: Id }>()
const page = ref(1)
const score = ref<number | null>(null)
const content = ref('')
const anonymous = ref(false)
const inputId = useId()
const hasEvaluation = ref(false)
const mineLoaded = ref(false)
const saving = ref(false)

const summary = useRequest(() => getEvaluationSummary(props.courseId), {
  formatResult: unwrapData<CourseEvaluationSummaryVO>,
})
const evaluations = useRequest(
  () => getEvaluationPage({ courseId: props.courseId, pageNo: page.value, pageSize: 10 }),
  {
    formatResult: unwrapData<PageDTO<CourseEvaluationVO>>,
    refreshDeps: [() => page.value],
  },
)
const mine = useRequest(() => getMyEvaluation(props.courseId), {
  formatResult: unwrapData<CourseEvaluationVO | null>,
  onSuccess: (value) => {
    hasEvaluation.value = Boolean(value)
    score.value = value?.score ?? null
    content.value = value?.content ?? ''
    anonymous.value = Boolean(value?.anonymous)
    mineLoaded.value = true
  },
})

const canSubmit = computed(() => mineLoaded.value && !saving.value && score.value != null)

const submit = async (): Promise<void> => {
  const selectedScore = score.value
  if (!canSubmit.value || selectedScore == null) return
  saving.value = true
  try {
    const result = await saveEvaluation({
      courseId: props.courseId,
      score: selectedScore,
      content: content.value.trim(),
      anonymous: anonymous.value,
    })
    if (result.code !== 200) return

    hasEvaluation.value = true
    getToast()?.add({ severity: 'success', summary: '评价已保存', life: 2500 })
    summary.refresh()
    if (page.value === 1) evaluations.refresh()
    else page.value = 1
  } catch {
    // 请求拦截器显示错误，保留表单内容。
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="mt-18px space-y-18px" aria-label="课程评价">
    <div
      v-if="summary.data.value?.total"
      class="flex flex-wrap items-center gap-16px rounded-8px bg-surface-5 p-16px"
    >
      <div class="text-22px font-600">{{ summary.data.value.avgScore.toFixed(1) }} 分</div>
      <div class="text-14px text-ink-3">
        {{ summary.data.value.total }} 条评价 · 好评率 {{ summary.data.value.goodRate }}%
      </div>
    </div>

    <form
      class="evaluation-editor grid min-w-0 gap-16px rounded-12px bg-surface-5 p-16px md:p-20px"
      @submit.prevent="submit"
    >
      <h3 class="text-18px font-600">{{ hasEvaluation ? '修改我的评价' : '发表课程评价' }}</h3>
      <button
        v-if="mine.error.value"
        type="button"
        class="justify-self-start border-none bg-transparent font-bt"
        @click="mine.refresh()"
      >
        重新加载我的评价
      </button>
      <div class="flex flex-wrap items-center gap-x-12px gap-y-4px text-14px">
        <span :id="inputId + '-score'" class="font-500">课程评分</span>
        <Rating
          v-model="score"
          class="evaluation-rating"
          role="radiogroup"
          :aria-labelledby="inputId + '-score'"
          :disabled="!mineLoaded || saving"
        />
        <span class="text-12px text-ink-3">{{ score ? `${score} / 5` : '请选择星级' }}</span>
      </div>
      <div class="grid min-w-0 gap-6px">
        <label :for="inputId + '-content'" class="text-14px font-500">评价内容</label>
        <Textarea
          :id="inputId + '-content'"
          v-model="content"
          auto-resize
          placeholder="分享你的学习体验"
          rows="3"
          maxlength="512"
          class="evaluation-textarea w-full"
          :disabled="!mineLoaded || saving"
        />
        <span class="justify-self-end text-12px text-ink-3">{{ content.length }} / 512</span>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-12px">
        <div class="flex items-center gap-8px text-14px text-ink-2">
          <Checkbox
            v-model="anonymous"
            binary
            :input-id="inputId + '-anonymous'"
            :disabled="!mineLoaded || saving"
          />
          <label :for="inputId + '-anonymous'" class="cursor-pointer">匿名发表</label>
        </div>
        <button
          type="submit"
          class="evaluation-submit bt-red rounded-8px border-none px-20px text-14px font-600 disabled:(cursor-not-allowed opacity-60)"
          :disabled="!canSubmit"
        >
          {{ hasEvaluation ? '保存评价' : '发表评价' }}
        </button>
      </div>
    </form>

    <p v-if="evaluations.loading.value && !evaluations.data.value" role="status" class="text-ink-3">
      正在加载评价…
    </p>
    <button
      v-else-if="evaluations.error.value"
      type="button"
      class="border-none bg-transparent font-bt"
      @click="evaluations.refresh()"
    >
      重新加载评价列表
    </button>
    <template v-else-if="evaluations.data.value?.list?.length">
      <EvaluationThread
        v-for="item in evaluations.data.value.list"
        :key="item.id"
        :evaluation="item"
      />
      <nav
        v-if="evaluations.data.value.pages > 1"
        aria-label="评价分页"
        class="flex items-center gap-14px text-14px"
      >
        <button
          type="button"
          class="font-bt border-none bg-transparent"
          :disabled="page <= 1 || evaluations.loading.value"
          @click="page--"
        >
          上一页
        </button>
        <span>{{ page }} / {{ evaluations.data.value.pages }}</span>
        <button
          type="button"
          class="font-bt border-none bg-transparent"
          :disabled="page >= evaluations.data.value.pages || evaluations.loading.value"
          @click="page++"
        >
          下一页
        </button>
      </nav>
    </template>
    <p
      v-else-if="evaluations.data.value"
      class="rounded-8px bg-surface-5 px-16px py-20px text-ink-3"
    >
      暂无评价。
    </p>
  </section>
</template>

<style scoped lang="scss">
.evaluation-editor {
  grid-template-columns: minmax(0, 1fr);
}

.evaluation-rating {
  --p-rating-icon-size: 1.4rem;
  --p-rating-icon-active-color: #b86a15;
  --p-rating-icon-hover-color: #b86a15;
}

.evaluation-textarea {
  min-width: 0;
  max-width: 100%;
  min-height: 7rem;
  max-height: 12rem;
  resize: none;
  overflow-y: auto;
  line-height: 1.6;
}

.evaluation-submit {
  min-height: 44px;
  min-width: 7rem;
}
</style>
