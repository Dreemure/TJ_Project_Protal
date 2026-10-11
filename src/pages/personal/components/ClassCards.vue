<script setup lang="ts">
/**
 * 我的课程 - 课程卡片（迁移自 tj-protal/src/pages/personal/components/ClassCards.vue）。
 *
 * 两种形态：
 *   - type='1'：最近学习，多一行「正在学习：第 N 节」，只给「继续学习」；
 *   - type='2'：全部课程，按 status / planStatus 给出学习按钮与「创建 / 修改 / 删除计划」，
 *               这几个操作通过 planHandle 抛给页面处理（老项目的做法，保持一致）。
 *
 * 字段按后端 `LearningLessonVO` / `LearningPlanVO` 取：封面是 `courseCoverUrl`、
 * 已学章节数是 `learnedSections`（老前端写的 `coverUrl` / `finished` 后端不返回）。
 */
import dayjs from 'dayjs'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import type { MyClassItem, PlanItem } from '../types/myClass'

/** 课程行：课表字段（最近学习 / 全部课程）与计划字段合成的可选集 */
type ClassCardRow = Partial<MyClassItem & PlanItem>

/** 计划弹窗回调载荷，与老项目 emit('planHandle', { data, type }) 一致 */
interface PlanHandlePayload {
  data: ClassCardRow
  type: 'add' | 'edit' | 'del'
}

const props = withDefaults(
  defineProps<{
    data?: ClassCardRow
    /** '1' 最近学习 / '2' 全部课程 */
    type?: string
  }>(),
  {
    data: () => ({}),
    type: '1',
  },
)

const emit = defineEmits<{ (e: 'planHandle', payload: PlanHandlePayload): void }>()

const router = useRouter()

const coverUrl = computed(() => props.data.courseCoverUrl ?? '')
const learnedSections = computed(() => props.data.learnedSections ?? 0)

/**
 * 有效日期。老项目直接 `new Date(createTime).toLocaleDateString()`，
 * createTime 缺失时会渲染出 Invalid Date，这里补了有效性判断。
 */
const termText = computed(() => {
  const expire = dayjs(props.data.expireTime)
  if (!props.data.expireTime || !expire.isValid()) return '永久有效'

  const create = dayjs(props.data.createTime)
  return create.isValid()
    ? `${create.format('YYYY-MM-DD')} - ${expire.format('YYYY-MM-DD')}`
    : expire.format('YYYY-MM-DD')
})

/** id 可用性判断：id 是 `Id`（可能是雪花号字符串），运行时仍可能给空串 / null */
const hasId = (id: unknown): boolean => id !== undefined && id !== null && id !== ''

const goDetails = (): void => {
  const id = props.data.courseId
  if (!hasId(id)) return
  router.push({ path: '/classDetails', query: { id: String(id) } })
}

/** 学习页：老项目 /learning/index?id=xxx，本项目是 /learning?id=xxx */
const goLearning = (): void => {
  const id = props.data.courseId
  if (!hasId(id)) return
  router.push({ path: '/learning', query: { id: String(id) } })
}

const planActive = (type: 'add' | 'edit' | 'del'): void => {
  emit('planHandle', { data: props.data, type })
}
</script>

<template>
  <div
    class="marg-bt-20 flex items-center border-b-2 border-solid border-ink-5 pb-20px last:border-b-0 max-md:(flex-col items-stretch)"
  >
    <img
      :src="coverUrl"
      alt=""
      class="h-132px w-236px shrink-0 cursor-pointer rounded-8px object-cover max-md:(h-auto w-full)"
      @click="goDetails"
    />

    <div class="marg-rt-20 ml-20px flex-1 ft-14 leading-30px max-md:(ml-0 mt-12)">
      <div class="ft-20 ft-wt-500 leading-40px">{{ data.courseName }}</div>
      <div>
        <span class="inline-block min-w-85px text-ink-3">有效日期：</span>
        {{ termText }}
      </div>
      <div>
        <span class="inline-block min-w-85px text-ink-3">已学习：</span>
        <em class="not-italic text-main">{{ learnedSections }}</em> / {{ data.sections ?? 0 }}
      </div>
      <div v-if="type === '1'">
        <span class="inline-block min-w-85px text-ink-3">正在学习：</span>
        第{{ data.latestSectionIndex ?? 1 }}节 {{ data.latestSectionName }}
      </div>
    </div>

    <div class="flex shrink-0 flex-col max-md:(flex-row flex-wrap gap-10px)">
      <div v-if="type === '1'" class="my-10px flex h-40px w-114px items-center max-md:(w-auto)">
        <span class="bt bt-round" @click="goLearning">继续学习</span>
      </div>

      <template v-if="type === '2'">
        <div
          v-if="data.status !== 3"
          class="my-10px flex h-40px w-114px items-center max-md:(w-auto)"
          @click="goLearning"
        >
          <span class="bt bt-round">
            {{ data.status === 0 ? '马上学习' : data.status === 2 ? '重新学习' : '继续学习' }}
          </span>
        </div>

        <div
          v-if="data.status !== 3 && data.planStatus === 0"
          class="my-10px flex h-40px w-114px items-center max-md:(w-auto)"
          @click="planActive('add')"
        >
          <span class="bt-grey bt-round">创建计划</span>
        </div>
        <div
          v-if="data.status !== 3 && data.planStatus === 1"
          class="my-10px flex h-40px w-114px items-center max-md:(w-auto)"
          @click="planActive('edit')"
        >
          <span class="bt-grey bt-round">修改计划</span>
        </div>
        <div
          v-if="data.status === 3"
          class="my-10px flex h-40px w-114px items-center max-md:(w-auto)"
          @click="planActive('del')"
        >
          <span class="bt-grey bt-round">删除课程</span>
        </div>
      </template>
    </div>
  </div>
</template>
