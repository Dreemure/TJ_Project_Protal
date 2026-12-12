<script setup lang="ts">
/**
 * 考试批阅详情（迁移自 tj-protal/src/pages/personal/myExamDetails.vue）。
 *
 * 页面数据分两部分：
 *   1. 顶部信息表 —— 全部来自路由 query（`?id=&courseName=&sectionName=&duration=&commitTime=&score=`，
 *      见 docs/migration-conventions.md 第 8 节），所以用 `String(route.query.x ?? '')` 逐项兜底
 *      （query 的值可能是 string[]）；
 *   2. 答题详情 —— `getExamDetails(id)` 返回的是**对象** `ExamRecordDetailVO`
 *      （头顶字段 + `details[]` 逐题结果）。老实现把它当数组读（`as unknown as ExamRow[]` +
 *      `Array.isArray` 兜底），所以答题卡与题目列表**永远是空的**；这里改成读对象 + `details[]`。
 *      单题字段是**扁平**的：`{ questionId, questionName, questionType, options, answer,
 *      correctAnswer, analysis, score, isCorrect }`，没有嵌套的 `question` 对象。
 *
 * 修复的老项目 bug：
 *   1. `answerChange` 里 `case 2 || 3:` 实际恒等于 `case 2`，多选题 / 不定项永远走不到 3 分支，
 *      这里改成 `case 2: case 3:` 穿透；
 *   2. 判断题 `val ? '正确' : '错误'` 会把字符串 `'0'` 判成正确，这里显式列举真值；
 *   3. 总分用 ref 累加，请求多次会翻倍、数据为 null 时抛错，这里直接取后端 `totalScore`；
 *   4. 学员名称取的是拼错的 `stroe.getUserInfo.name`，这里从 `@/stores/user` 取，
 *      并对「昵称缺失」回落到登录用户名。
 *
 * 重构（vue-hooks-plus）：答题详情交给 `useRequest`，手写的 `loading` + try/catch/finally 已删除，
 * `data` 为 undefined 时的兜底（空数组 + Empty）留在页面里。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'

import { getExamDetails } from '@/api/class'
import type { ExamRecordDetailVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import iconRight from '@/assets/icon_right.png'
import iconWrong from '@/assets/icon_wrong.png'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import { sanitizeHtml } from '@/utils/sanitizeHtml'
import { useUserStore } from '@/stores/user'
import { timeFormat, upperAlpha } from '@/utils/tool'

import BreadCrumb from './components/BreadCrumb.vue'
import { PERSONAL_SEO } from './seo'
import type { ExamDetailItem } from './types/myExamDetail'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myExamDetails

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const route = useRoute()
const store = useUserStore()

/**
 * 考试记录 id：query 里是字符串，而它本身就是考试记录 id：后端保留 `BrowserCompatible`，
 * 雪花号到前端仍是**字符串**，`Number()` 会截断成另一条记录，所以原样保留。
 */
const recordId = computed<Id>(() => {
  const raw = route.query.id
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' ? value : ''
})

/** id 就绪才发请求（老项目同样先判空）：`Number()` 只用于「是不是正数」的判断 */
const recordIdReady = computed<boolean>(() => {
  const numeric = Number(recordId.value)
  return Number.isFinite(numeric) && numeric > 0
})

const { data, loading, mutate } = useRequest(() => getExamDetails(recordId.value), {
  ready: recordIdReady,
  // 显式实例化泛型：打断 options → onError → mutate → useRequest 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<ExamRecordDetailVO>,
  // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时清空，页面走 Empty 空状态
  onError: () => mutate(undefined),
})

/** 逐题批阅结果（详情对象里的 `details`，缺失时按空列表渲染） */
const details = computed<ExamDetailItem[]>(() => data.value?.details ?? [])

/** route.query 的值可能是 string / string[] / null，统一转成字符串 */
const str = (value: unknown): string => {
  if (Array.isArray(value)) return String(value[0] ?? '')
  return value === undefined || value === null ? '' : String(value)
}

const courseName = computed(() => str(route.query.courseName))
const sectionName = computed(() => str(route.query.sectionName))
const commitTime = computed(() => str(route.query.commitTime))
const score = computed(() => str(route.query.score) || '0')
const durationText = computed(() => {
  const duration = str(route.query.duration)
  return duration ? timeFormat(duration) : '00 : 00 : 00'
})
const studentName = computed(() => store.userInfo.name ?? store.userInfo.username ?? '')

/** 总分：优先用详情接口的 `totalScore`，缺失时按逐题得分累加 */
const total = computed<number>(
  () => data.value?.totalScore ?? details.value.reduce((sum, item) => sum + (item.score ?? 0), 0),
)

/** 问题类型：1 单选，2 多选，3 不定向选择，4 判断，5 主观 */
const answerChange = (type: unknown, val: unknown): string => {
  switch (Number(type)) {
    case 1:
      return isNaN(Number(val)) ? String(val ?? '') : upperAlpha(Number(val))
    case 2:
    case 3: {
      const arr = typeof val === 'string' ? val.split(',') : Array.isArray(val) ? val : []
      return arr
        .map((item) => (isNaN(Number(item)) ? String(item) : upperAlpha(Number(item))))
        .join(',')
    }
    case 4:
      return val === true || val === 1 || val === '1' || val === 'true' ? '正确' : '错误'
    default:
      return String(val ?? '')
  }
}
</script>

<template>
  <div id="personal_MyExamDetails">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <BreadCrumb title="我的考试" current="考试批阅" />

      <div class="mb-20px ft-20 ft-wt-600">考试批阅</div>

      <!-- 顶部信息表 -->
      <div class="border-l border-t border-solid border-ink-5">
        <div class="flex max-md:flex-col">
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">所属课程</div>
            <div class="ft-14">{{ courseName || '--' }}</div>
          </div>
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">测试名称</div>
            <div class="ft-14">{{ sectionName || '--' }}</div>
          </div>
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">学员名称</div>
            <div class="ft-14">{{ studentName || '--' }}</div>
          </div>
        </div>
        <div class="flex max-md:flex-col">
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">所用时长</div>
            <div class="ft-14">{{ durationText }}</div>
          </div>
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">提交时间</div>
            <div class="ft-14">{{ commitTime || '--' }}</div>
          </div>
          <div class="flex-1 border-b border-r border-solid border-ink-5 p-20px max-md:p-10px">
            <div class="marg-bt-10 ft-wt-600 ft-cl-1">总 分 数</div>
            <div class="ft-14">{{ score }} / {{ total }}</div>
          </div>
        </div>
      </div>

      <div v-if="loading" class="py-40px text-center ft-14 text-ink-3">数据加载中…</div>

      <template v-else-if="details.length > 0">
        <!-- 答题卡 -->
        <div class="marg-bt-20 mt-30px ft-16 ft-wt-600">答题卡</div>
        <div class="mb-30px">
          <span
            v-for="(item, index) in details"
            :key="item.questionId ?? index"
            class="marg-rt-10 marg-bt-10 inline-block h-22px w-22px rounded-2px text-center ft-14 leading-22px text-white"
            :class="item.isCorrect ? 'bg-success' : item.answer ? 'bg-danger' : 'bg-dim-1'"
          >
            {{ index + 1 }}
          </span>
        </div>

        <!-- 题目列表 -->
        <div>
          <div v-for="(item, index) in details" :key="item.questionId ?? index" class="marg-bt-40">
            <div class="mt-20px mb-10px flex">
              <img
                :src="item.isCorrect ? iconRight : iconWrong"
                alt=""
                class="mr-25px h-32px w-32px shrink-0"
              />
              <div class="ft-20 leading-32px">
                {{ index + 1 }}. <span v-html="sanitizeHtml(item.questionName)" />
              </div>
            </div>

            <ul class="ft-14 leading-34px md:pl-80px">
              <!-- options 是批阅快照（字符串数组），按下标生成 A/B/C/D，正文直接渲染 -->
              <li v-for="(opt, optIndex) in item.options ?? []" :key="optIndex" class="flex">
                <span class="marg-rt-10 shrink-0">{{ upperAlpha(optIndex + 1) }}.</span>
                <span v-html="sanitizeHtml(opt)" />
              </li>
            </ul>

            <div
              class="marg-bt-20 mt-10px rounded-4px bg-surface-5 p-20px ft-14 max-md:p-10px md:ml-60px"
            >
              <div class="marg-bt-20 flex flex-wrap gap-x-40px gap-y-6px">
                <div class="ft-wt-600">
                  你的答案：{{ answerChange(item.questionType, item.answer) }}
                </div>
                <div class="ft-wt-600 text-success">
                  正确答案：{{ answerChange(item.questionType, item.correctAnswer) }}
                </div>
                <div>得分：{{ item.score ?? 0 }}</div>
              </div>
              <div v-if="item.analysis" class="flex">
                <span class="shrink-0">答案解析：</span>
                <span v-html="sanitizeHtml(item.analysis)" />
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else class="py-40px"><Empty desc="暂无答题记录" /></div>
    </div>
  </div>
</template>
