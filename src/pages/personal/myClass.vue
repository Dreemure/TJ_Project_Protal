<script setup lang="ts">
/**
 * 我的课程（迁移自 tj-protal/src/pages/personal/myClass.vue）。
 *
 * 三块内容：最近学习 / 学习计划 / 全部课程，外加创建-修改学习计划的弹窗。
 * 迁移要点：
 *   1. `el-dialog` → PrimeVue `Dialog`，`el-input type=number` → `InputNumber`（自带 1~50 夹取，
 *      等价于老项目 `planDayHandle` 里的手写边界处理）；
 *   2. `moment` → `dayjs`（`lastTime` 的「每周 n 节 → 预计学完时间」算法与老项目一致）；
 *   3. 老项目每个请求失败都自己 `ElMessage` 报错，这里交给 axios 拦截器统一提示，
 *      catch 里只做安全兜底，保证后端不可用时页面呈现空状态而不是白屏；
 *   4. 字段按后端 VO 取：课表条目是 `LearningLessonVO`（封面 `courseCoverUrl`、进度
 *      `learnedSections` / `sections`），计划条目是 `LearningPlanVO`（本周 `weekLearnedSections`、
 *      总进度 `learnedSections`）；三个接口的分页结果都是 `PageDTO<T>`（`{ total, pages, list }`）。
 *
 * 请求处理：三个接口的结果都用于渲染，各自交给 `useRequest`（`loading` 取三者之或）；
 * 计划弹窗用 `useBoolean`，创建计划 / 删除课程直接调用接口。
 */
import dayjs from 'dayjs'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import { computed, ref } from 'vue'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import { creatPlans, delMyClass, getMyLearning, getMyPlan, getMylessons } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { ApiResponse, Id } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'
import { getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import ClassCards from './components/ClassCards.vue'
import PlanTable from './components/PlanTable.vue'
import { PERSONAL_SEO } from './seo'
import type { MyClassItem, PlanItem } from './types/myClass'
import type { PageDTO } from '@/api/types'
import type { LearningPlanPageVO, LearningLessonVO } from '@/api/class'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myClass

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

/** 课程行：课表字段（最近学习 / 全部课程）与计划字段合成一份，字段全部可选，模板不炸 */
type MyClassRow = Partial<MyClassItem & PlanItem>

/** 计划弹窗的载荷形态与 ClassCards.vue 的 emit 保持一致 */
interface PlanHandlePayload {
  data: MyClassRow
  type: 'add' | 'edit' | 'del'
}

// ---------------- 最近学习 ----------------
/**
 * 先声明 `mutateLearning` 再解构赋值：`onError` 里引用了同一次解构出来的 `mutate`，
 * 直接解构会让 options → onError → mutate → useRequest 返回类型形成循环推断，
 * tsgo 会把 data 推成 `{}`。前置声明（参数类型与实参 `null` 一致）即可打断循环。
 * `formatResult` 的入参显式标成 `ApiResponse<LearningLessonVO>`，
 * 避免 tsgo 在循环里把 `res` 推成服务的联合返回类型。
 */
let mutateLearning: (data?: LearningLessonVO | null) => void = () => {}
const {
  data: learningResult,
  loading: learningLoading,
  mutate: __mutateLearning,
} = useRequest(() => getMyLearning(), {
  // 后端返回的是单个对象 `LearningLessonVO`（没有在学课程时字段为空）
  formatResult: (res: ApiResponse<LearningLessonVO>): LearningLessonVO | null =>
    unwrapData(res) ?? null,
  // 拦截器已统一提示，这里沿用原 catch 的兜底
  onError: () => mutateLearning(null),
})
mutateLearning = __mutateLearning

const learningData = computed<MyClassRow | null>(() => learningResult.value ?? null)

// ---------------- 学习计划 ----------------
const {
  data: planResult,
  loading: planLoading,
  run: getPlanData,
  mutate: mutatePlan,
} = useRequest(() => getMyPlan(), {
  // `LearningPlanPageVO` 继承 PageDTO，另外带本周统计（weekFinished / weekTotalPlan / weekPoints）
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<LearningPlanPageVO>,
  // 拦截器已统一提示，这里沿用原 catch 的兜底
  onError: () => mutatePlan(undefined),
})

const planData = computed<PlanItem[]>(() => planResult.value?.list ?? [])
const weekFinishedAmount = computed(() => Number(planResult.value?.weekFinished ?? 0)) // 本周已完成的计划数量
const weekPlanAmount = computed(() => Number(planResult.value?.weekTotalPlan ?? 0)) // 本周总的计划数量
const totalPoints = computed(() => Number(planResult.value?.weekPoints ?? 0)) // 本周积分值

// ---------------- 全部课程 ----------------
const {
  data: myClassResult,
  loading: lessonsLoading,
  run: getMylessonsData,
  mutate: mutateMyClass,
} = useRequest(() => getMylessons(), {
  // 分页返回是 `PageDTO<LearningLessonVO>`
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<PageDTO<LearningLessonVO>>,
  // 拦截器已统一提示，这里沿用原 catch 的兜底
  onError: () => mutateMyClass(undefined),
})

const myClassData = computed<MyClassRow[]>(() => myClassResult.value?.list ?? [])
const count = computed(() => Number(myClassResult.value?.total ?? 0))

// 三个接口互不依赖、并发拉取；任一在请求中就算加载中（与原 Promise.all 的时机一致）
const loading = computed(() => learningLoading.value || planLoading.value || lessonsLoading.value)

// ---------------- 创建 / 修改 / 删除计划 ----------------
const [dialogVisible, { setTrue: openDialog, setFalse: closeDialog }] = useBoolean(false)
const dialogTitle = ref('创建计划')
const currentData = ref<MyClassRow | null>(null)
/** 每周学习节数；InputNumber 的值为 number | null */
const weekFreq = ref<number | null>(1)
/** 该课程总节数，用于估算学完时间 */
const sections = ref(0)

const lastTime = computed(() => {
  const freq = weekFreq.value ?? 0
  if (freq < 1) return ''
  // 每周学 n 节：m = 总节数 / n，不足一周按一周算，从今天起往后推 m * 7 天（老项目算法）
  return dayjs()
    .add(Math.ceil(sections.value / freq) * 7, 'day')
    .format('YYYY-MM-DD')
})

/** 删除课程表里的课程 */
const delMyClassData = async (courseId?: Id): Promise<void> => {
  if (courseId === undefined) return
  try {
    await delMyClass(courseId)
    // 删除成功后重新拉列表（run() 不抛错，失败时上面的 onError 已把数据清空）
    getMylessonsData()
    getPlanData()
  } catch {
    // 拦截器已提示
  }
}

const planHandle = (payload: PlanHandlePayload): void => {
  const { data, type } = payload

  if (type === 'del') {
    void delMyClassData(data.courseId)
    return
  }

  currentData.value = data
  sections.value = Number(data.sections ?? 0)
  weekFreq.value = type === 'edit' ? Number(data.weekFreq ?? 1) : 1
  dialogTitle.value = type === 'edit' ? '修改计划' : '创建计划'
  openDialog()
}

/** 创建 / 修改计划 */
const createPlan = async (): Promise<void> => {
  // 后端 `LearningPlanDTO` 只有 courseId + freq：courseId 原样传（雪花号是字符串，别数值化）
  const courseId = currentData.value?.courseId
  if (courseId === undefined) return

  try {
    await creatPlans({ freq: weekFreq.value ?? 1, courseId })
    closeDialog()
    getPlanData()
    getToast()?.add({
      severity: 'success',
      summary: `${dialogTitle.value}成功`,
      life: 3000,
    })
  } catch {
    // 拦截器已提示
  }
}
</script>

<template>
  <div id="personal_MyClass">
    <!-- 首次加载占位：后端不可用时 onError 会把数据降级成空值，最终走各区块的 Empty -->
    <div v-if="loading" class="rounded-8px bg-white px-30px py-20px max-md:px-15px">
      <SkeletonList variant="detail" :count="2" />
    </div>

    <template v-else>
      <!-- 最近学习 -->
      <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
        <CardsTitle class="marg-bt-20" title="最近学习" />
        <ClassCards v-if="learningData" :data="learningData" type="1" />
        <div v-else class="py-30px"><Empty desc="暂无最近学习记录" /></div>
      </div>

      <!-- 学习计划 -->
      <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
        <CardsTitle class="marg-bt-20" title="学习计划">
          <div class="ft-14 ft-wt-400 max-md:(marg-bt-10 ft-12)">
            <span class="marg-rt-20">
              本周计划：<em class="not-italic text-main">{{ weekFinishedAmount || 0 }}</em> /
              {{ weekPlanAmount || 0 }}
            </span>
            <span>
              积分奖励：<em class="not-italic text-main">{{ totalPoints || 0 }}</em>
            </span>
          </div>
        </CardsTitle>
        <PlanTable v-if="planData.length > 0" :data="planData" />
        <div v-else class="py-30px"><Empty desc="暂无学习计划" /></div>
      </div>

      <!-- 全部课程 -->
      <div
        id="allClass"
        class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)"
      >
        <CardsTitle class="marg-bt-20" title="全部课程" />
        <template v-if="myClassData.length > 0">
          <ClassCards
            v-for="item in myClassData"
            :key="item.id ?? item.courseId"
            :data="item"
            type="2"
            @plan-handle="planHandle"
          />
          <!-- 老项目这块只在课程数 > 10 时出现，且没有绑定任何行为（占位）；保持一致 -->
          <div v-if="count > 10" class="fx-ct ft-18 ft-wt-600">查看全部</div>
        </template>
        <div v-else class="py-30px"><Empty desc="还没有已购课程" /></div>
      </div>
    </template>

    <!-- 创建 / 修改计划 -->
    <Dialog
      :visible="dialogVisible"
      :header="dialogTitle"
      modal
      :style="{ width: '30%' }"
      @update:visible="closeDialog"
    >
      <div class="ft-14 leading-40px">
        <div class="mb-20px flex items-center">
          <span class="inline-block min-w-100px">每周学习节数:</span>
          <InputNumber v-model="weekFreq" :min="1" :max="50" :use-grouping="false" class="w-full" />
        </div>
        <div class="flex items-center">
          <span class="inline-block min-w-100px">预计学完时间:</span>
          <div class="w-full rounded-4px border border-solid border-ink-4 px-10px">
            {{ lastTime }}
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end">
          <div class="marg-rt-20 w-80px" @click="closeDialog">
            <span class="bt bt-grey">取消</span>
          </div>
          <div class="w-80px" @click="createPlan"><span class="bt">确定</span></div>
        </div>
      </template>
    </Dialog>
  </div>
</template>
