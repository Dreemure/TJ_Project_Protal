<script setup lang="ts">
/**
 * 学习页练习 / 考试（迁移自 tj-protal/src/pages/learning/components/Practise.vue）
 *
 * 修掉的老项目问题：
 *   1. `params = ref(subjectList)` 是同一个数组的别名，答题卡和题目列表其实是同一个引用，
 *      一旦重新赋值就会脱钩 —— 直接只用 subjectList；
 *   2. 「是否已作答」用 `answers != ''` 判断，判断题选「错误」(false) 会被当成没作答
 *      （false == '' 为真），改成显式的 isAnswered；
 *   3. 提交时对 `answers.sort(...)` 直接调用，判断题的布尔值会抛 TypeError，
 *      改成先归一化成字符串；
 *   4. el-radio / el-checkbox → PrimeVue RadioButton / Checkbox；
 *   5. 题目请求交给 `useRequest`（loading 由 hook 提供），交卷是动作类请求，直接调用接口；
 *   6. 小节没配题时后端不返回 `examId`，老实现照样能点「提交试卷」，
 *      发一次注定失败的 `POST /exam/v2/exams/details`（拦截器弹错）；
 *      现在 `examId` 为空即禁用按钮并提示「本小节暂无题目」，一个请求都不发。
 *
 * 与前端的作答口径（后端 ExamRecordServiceImpl#isCorrect 为准）：
 *   - 选项现在由后端返回 `[{ key: 'A', content: '...' }]`（ExamOptionVO），
 *     `key` 只用来显示，**绑定值必须是 1 起始的选项序号**（多选用逗号分隔）；
 *   - 取题接口不返回正确答案与解析，交卷后走考试记录详情才能回看。
 */
import { computed, onBeforeUnmount } from 'vue'

import { useBoolean, useRequest } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import RadioButton from 'primevue/radiobutton'
import Skeleton from 'primevue/skeleton'

import { EXAM_RECORD_STATUS, getSubject, postSubject } from '@/api/subject'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import Empty from '@/components/Empty.vue'
import RichTextEditor from '@/components/RichTextEditor.vue'
import { sanitizeHtml } from '@/utils/sanitizeHtml'
import type {
  AnswerValue,
  ExamInfo,
  PlayHandlePayload,
  PracticeQuestion,
} from '@/pages/learning/types/learning'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

const props = withDefaults(
  defineProps<{
    /** 小节 id */
    id?: string
    /** 练习/考试信息：{ sectionId, type, courseId }，type 1 练习 2 考试 */
    examInfo?: ExamInfo
  }>(),
  {
    id: '',
  },
)

const emit = defineEmits<{ (e: 'playHadle', payload: PlayHandlePayload): void }>()

/**
 * 拉取题目：原来在 onMounted 里无条件调用 → 默认自动执行。
 * loading / data / error 交给 `useRequest`；失败时 data 停在 undefined，列表走空状态。
 */
const { data: subjectData, loading } = useRequest(
  () =>
    // 入参契约是 { sectionId, type, courseId }：sectionId 是小节（或测试节点）id
    getSubject({
      sectionId: props.examInfo?.sectionId,
      type: props.examInfo?.type,
      courseId: props.examInfo?.courseId,
    }),
  {
    formatResult: (res) => unwrapData(res),
    onError: () => {
      // 拦截器已统一提示；data 停在 undefined，列表走空状态
    },
  },
)

/** 题目列表；`data` 首屏是 undefined，沿用空数组兜底 */
const subjectList = computed<PracticeQuestion[]>(() => subjectData.value?.questions ?? [])

/** 试卷 id（= 取题接口返回的 examId，交卷时原样回传；没有可答题目时后端返回 null） */
const examId = computed<Id>(() => subjectData.value?.examId ?? 0)

/**
 * 是否可以交卷。
 *
 * 小节没配题时后端**不返回** `examId`（取题接口给的是空题目 + 空 examId），
 * 这时提交必然失败（`POST /exam/v2/exams/details` 会被拦截器弹错），所以按钮要禁用。
 * 只看接口原始值，不用上面的 `examId`（它兜底成 0，判断不出「有没有题」）。
 */
const canSubmit = computed<boolean>(() => {
  const id = subjectData.value?.examId
  if (id === undefined || id === null) return false
  // 雪花 id 一律当字符串比较，不做数值化
  const text = String(id)
  return text !== '' && text !== '0'
})

/** 是否已经交卷（离开练习页时用它决定是否再提醒） */
const [isSubmit, { setTrue: markSubmitted }] = useBoolean(false)

/** 是否已作答：数组看长度，字符串看非空，布尔（判断题）永远算已作答 */
const isAnswered = (item: PracticeQuestion): boolean => {
  const value = item.answers
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.trim() !== ''
  return value !== undefined && value !== null
}

/**
 * 把作答值归一化成接口要求的字符串。
 *
 * 多选必须用**逗号**拼接：后端 `normalizeChoiceAnswer` 是按逗号拆开、排序后再与题库答案
 * 比对的，拼成 "12" 会被当成一个选项序号，永远判错。
 */
const toAnswerText = (value: AnswerValue | undefined): string => {
  if (Array.isArray(value)) {
    return [...value]
      .map((item) => String(item))
      .sort((a, b) => Number(a) - Number(b))
      .join(',')
  }
  if (value === undefined || value === null) return ''
  // 判断题绑的是布尔值，String(false) = 'false'（后端把 '1' 与 'true' 都认成「正确」）
  return String(value)
}

/** 题型文案 */
const subjectTypeWt = (type: PracticeQuestion['type']): string => {
  switch (type) {
    case 1:
      return ' (选择题) '
    case 2:
      return ' (多选题) '
    case 3:
      return ' (不定项选择题) '
    case 4:
      return ' (判断题) '
    case 5:
      return ' (主观题) '
    default:
      return ''
  }
}

/** 未作答题数 */
const unansweredCount = computed(() => subjectList.value.filter((item) => !isAnswered(item)).length)

/** 交卷：没有题目直接不发请求，有未作答的先确认 */
const submit = (): void => {
  // 小节没配题（后端没给 examId）：按钮已禁用，这里再兜一层，不发注定失败的请求
  if (!canSubmit.value) return

  if (unansweredCount.value > 0) {
    getConfirm()?.require({
      message: '还有未提交答案，是否要提交答卷。',
      header: '确认交卷',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '确认提交',
      rejectLabel: '我再看看',
      accept: () => {
        void postSubjectHandle()
      },
      reject: () => {},
    })
    return
  }
  void postSubjectHandle()
}

/**
 * 提交试卷。
 * 交卷是动作类请求（成功后置交卷态 + 提示 + 回视频），直接调用接口即可；
 * 不套 `useLockFn`：它是「整组件一把锁」，会把答题卡上别处的点击一起丢掉。
 */
const postSubjectHandle = async (): Promise<void> => {
  // 同样兜一层：没配题时不发请求（页面上按钮已禁用、离开页面的提醒也不会触发）
  if (!canSubmit.value) return

  const examDetails = subjectList.value.map((item) => ({
    questionId: item.id,
    answer: toAnswerText(item.answers),
    questionType: item.type,
  }))

  const oversized = examDetails.find((item) => item.questionType === 5 && item.answer.length > 2000)
  if (oversized) {
    getToast()?.add({
      severity: 'warn',
      summary: '主观题内容过长',
      detail: '单道主观题内容（含富文本格式）请控制在 2000 字符以内',
      life: 4000,
    })
    return
  }

  try {
    // 交卷入参就是后端契约的 { id, examDetails }（id 是取题时拿到的 examId）
    const res = await postSubject({ examDetails, id: examId.value })
    if (res?.code === 200) {
      markSubmitted()
      const result = res.data
      const isPending = result?.status === EXAM_RECORD_STATUS.PENDING_REVIEW
      const detail = isPending
        ? `含 ${result.pendingSubjectiveCount ?? 1} 道主观题待老师人工批阅，当前客观题得分 ${result.score ?? 0} 分，批阅完成后将通过站内信通知`
        : '答案提交成功, 请前往个人中心查看'
      getToast()?.add({
        severity: isPending ? 'info' : 'success',
        summary: isPending ? '答卷已提交，等待人工批阅' : '提示',
        detail,
        life: isPending ? 5000 : 3000,
      })
      // tp = '9'：告诉页面回到视频
      emit('playHadle', { tp: '9' })
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 离开练习页时提醒交卷。
 *
 * 老项目就是挂在 onBeforeUnmount 上的（弹窗由全局 ConfirmDialog 渲染，
 * 所以即使组件已销毁，确认后仍能提交）——行为保持一致。
 */
onBeforeUnmount(() => {
  if (isSubmit.value) return
  if (unansweredCount.value === subjectList.value.length) return
  getConfirm()?.require({
    message: '还有未提交答案，是否要提交答卷。',
    header: '确认交卷',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '确认提交',
    rejectLabel: '我再看看',
    accept: () => {
      void postSubjectHandle()
    },
    reject: () => {},
  })
})
</script>

<template>
  <div
    class="flex h-[calc(100vh-var(--header-height))] bg-black p-30px max-md:(h-auto flex-col p-15px)"
  >
    <!-- 答题卡 -->
    <div class="mr-20px h-max w-188px bg-white p-15px max-md:(mb-15px w-full)">
      <div class="mb-20px text-14px text-ink">答题卡</div>

      <div class="mb-30px flex flex-wrap justify-start gap-10px">
        <span
          v-for="(item, index) in subjectList"
          :key="index"
          class="inline-block w-22px rounded-2px border border-solid text-center leading-22px"
          :class="
            isAnswered(item) ? 'border-success bg-success text-white' : 'border-ink-3 text-ink-3'
          "
        >
          {{ index + 1 }}
        </span>
      </div>

      <div class="mx-auto h-28px w-80px rounded-3px">
        <span
          class="bt text-14px! leading-28px!"
          :class="{ 'bt-dis': !canSubmit }"
          :aria-disabled="!canSubmit"
          @click="submit"
        >
          提交试卷
        </span>
      </div>

      <!-- 小节没配题（后端不给 examId）：按钮置灰禁用，这里说明原因，一个请求都不发 -->
      <p v-if="!loading && !canSubmit" class="mt-10px text-center text-12px text-ink-3">
        本小节暂无题目
      </p>
    </div>

    <!-- 题目 -->
    <div class="flex-1 overflow-auto bg-white p-30px max-md:p-15px">
      <template v-if="loading">
        <Skeleton height="120px" class="mb-15px" />
        <Skeleton height="120px" />
      </template>

      <Empty v-else-if="subjectList.length === 0" desc="暂无练习题目～" />

      <div v-else>
        <div v-for="(item, index) in subjectList" :key="item.id" class="mb-20px">
          <div class="my-16px leading-24px">
            <p>{{ index + 1 }}. {{ subjectTypeWt(item.type) }}</p>
            <!-- 题干来自题库，可能带 HTML 片段（与老项目一致用 v-html） -->
            <span v-html="sanitizeHtml(item.name)" />
          </div>

          <!-- 1 单选题；选项值用 1 起始的序号（后端判分口径），标签显示后端给的 key -->
          <div v-if="item.type === 1" class="flex flex-col gap-10px">
            <div v-for="(it, ind) in item.options" :key="it.key" class="flex items-center gap-8px">
              <RadioButton
                v-model="item.answers"
                :value="ind + 1"
                :input-id="`q${item.id}-${ind}`"
              />
              <label :for="`q${item.id}-${ind}`" class="flex cursor-pointer items-center gap-6px">
                <span>{{ it.key }}.</span>
                <span v-html="sanitizeHtml(it.content)" />
              </label>
            </div>
          </div>

          <!-- 2 多选题 / 3 不定项选择题 -->
          <div v-else-if="item.type === 2 || item.type === 3" class="flex flex-col gap-10px">
            <div v-for="(it, ind) in item.options" :key="it.key" class="flex items-center gap-8px">
              <Checkbox v-model="item.answers" :value="ind + 1" :input-id="`q${item.id}-${ind}`" />
              <label :for="`q${item.id}-${ind}`" class="flex cursor-pointer items-center gap-6px">
                <span>{{ it.key }}.</span>
                <span v-html="sanitizeHtml(it.content)" />
              </label>
            </div>
          </div>

          <!-- 4 判断题 -->
          <div v-else-if="item.type === 4" class="flex flex-col gap-10px">
            <div class="flex items-center gap-8px">
              <RadioButton v-model="item.answers" :value="true" :input-id="`q${item.id}-true`" />
              <label :for="`q${item.id}-true`" class="cursor-pointer">A. 正确</label>
            </div>
            <div class="flex items-center gap-8px">
              <RadioButton v-model="item.answers" :value="false" :input-id="`q${item.id}-false`" />
              <label :for="`q${item.id}-false`" class="cursor-pointer">B. 错误</label>
            </div>
          </div>

          <!-- 5 主观题：使用 AiEditor 富文本编辑器（考试模式关闭内置 AI 写作） -->
          <div v-else-if="item.type === 5">
            <RichTextEditor
              :model-value="typeof item.answers === 'string' ? item.answers : ''"
              :min-height="220"
              placeholder="请输入你的作答内容（支持富文本与代码块，提交后由老师人工批阅）"
              @update:model-value="(value) => (item.answers = value)"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
