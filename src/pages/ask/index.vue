<script setup lang="ts">
/**
 * 发布 / 编辑问题（迁移自 tj-protal/src/pages/ask/index.vue）
 *
 * 表单迁移说明：
 *   - el-input → PrimeVue InputText / Textarea（字数限制用原生 maxlength + 自己数）
 *   - el-checkbox → PrimeVue Checkbox（binary）
 *   - el-cascader（章 → 小节）→ 两个 PrimeVue Select：窄屏下多级弹层很难操作，
 *     改成「先选章、再选小节」，提交的 chapterId / sectionId 与老项目完全一致
 *   - el-form 的校验规则老项目是空对象（转载时只靠 isSend 拦），这里沿用 isSend
 */
import { computed, onMounted, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useRequest } from 'vue-hooks-plus'

import {
  getClassCourses,
  getQuestionsDetails,
  postQuestions,
  putQuestions,
} from '@/api/classDetails'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import type { AskForm, ChapterOption } from '@/pages/ask/types/ask'

import AskCareful from './components/AskCareful.vue'
import type { CourseCatalog } from '@/api/classDetails'

// 发布问题属于登录后的操作页：不索引、不跟踪、不留快照
// 页面内容依赖登录态，不声明 canonical
usePageSeo({
  title: '发布问题',
  description:
    '在天机学堂发布你的IT技术问题，获取Java、前端、Python、大数据、人工智能等课程的专业解答。与黑马程序员名师和同学互动交流，快速解决学习难题。',
  canonicalPath: null,
  indexing: 'protected',
})

const route = useRoute()
const router = useRouter()

/**
 * 课程名 / 是否编辑模式，都从 query 取（新路径契约见规范 §8）。
 * 课程 id 与问题 id 是雪花号：后端保留了 `BrowserCompatible`，下发到前端就是**字符串**，
 * 所以原样保留、不 `Number()`（会截断成另一门课 / 另一个问题）；
 * 取不到时是空串，提交仍会被 isSend 拦住（等价于原来回退 0）。
 */
const courseTitle = computed(() => String(route.query.title ?? ''))
const isEdit = computed(() => route.query.type === 'edit')
const courseId = computed<Id>(() => {
  const raw = route.query.id
  return typeof raw === 'string' && raw !== '' ? raw : ''
})
const queryId = computed<Id>(() => {
  const raw = route.query.queryId
  return typeof raw === 'string' && raw !== '' ? raw : ''
})

/** 章 → 小节 的可选项（接口失败时 data 停在 undefined，这里自然回退成空数组） */
const {
  data: chapterList,
  loading: optionsLoading,
  mutate: resetChapters,
} = useRequest(() => getClassCourses(courseId.value), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<CourseCatalog[]>,
  onError: () => resetChapters(() => undefined),
})

const chapterOptions = computed<ChapterOption[]>(() =>
  (chapterList.value ?? []).map((item) => ({
    value: item.id,
    label: item.name,
    children: (item.sections ?? []).map((section) => ({
      value: section.id,
      label: section.name,
    })),
  })),
)

const form = reactive<AskForm>({
  courseId: 0,
  chapterId: undefined,
  sectionId: undefined,
  title: '',
  anonymity: false,
  description: '',
})

/** 当前章下的小节选项 */
const sectionOptions = computed(
  () => chapterOptions.value.find((item) => sameId(item.value, form.chapterId))?.children ?? [],
)

/** 老项目的 isSend：课程、章、小节、标题、描述都不为空才允许提交 */
const isSend = computed(
  () =>
    Boolean(courseId.value) &&
    Boolean(form.chapterId) &&
    Boolean(form.sectionId) &&
    form.title.trim() !== '' &&
    form.description.trim() !== '',
)

/**
 * 编辑模式回显（只有 type=edit 时才请求一次，之后不再读它的 data，所以直接调用接口）。
 *
 * 后端 QuestionVO 不返回 courseId / chapterId / sectionId，所以只能回显标题、
 * 描述与匿名标记，章节需要用户重新选择（老项目从 data 里取这三个字段，
 * 取到的都是 undefined，等于把已有的 courseId 也覆盖掉了）。
 */
const loadQuestionDetail = async (): Promise<void> => {
  try {
    const detail = (await getQuestionsDetails(queryId.value))?.data
    if (!detail) return
    form.title = detail.title ?? ''
    form.description = detail.description ?? ''
    form.anonymity = Boolean(detail.anonymity)
  } catch {
    // 拦截器已统一提示；回显失败时保留表单原值
  }
}

onMounted(() => {
  form.courseId = courseId.value
  if (isEdit.value) {
    void loadQuestionDetail()
  }
})

/** 切换章时清掉已选小节，避免出现「章 A + 小节属于章 B」的组合 */
const onChapterChange = (): void => {
  form.sectionId = undefined
}

/** 提交：新增走 postQuestions，编辑走 putQuestions（动作类请求，直接调用接口即可） */
const submitForm = async (): Promise<void> => {
  const { chapterId, sectionId } = form
  // isSend 已保证章 / 小节都选过，这里显式收窄掉 undefined（id 一律原样传，不数值化）
  if (!isSend.value || chapterId === undefined || sectionId === undefined) return

  const payload = {
    courseId: courseId.value,
    chapterId,
    sectionId,
    title: form.title,
    description: form.description,
    anonymity: form.anonymity,
  }

  try {
    const res = isEdit.value
      ? await putQuestions({ ...payload, id: queryId.value })
      : await postQuestions(payload)

    if (res?.code === 200) {
      // 老项目用的是 `query: '查看我的问题'`（会被序列化成 "?查看我的问题"），
      // 这里按正常的 key/value 传，成功页读不到也不影响展示。
      router.push({ path: '/result/success', query: { title: '查看我的问题' } })
    }
  } catch {
    // 拦截器已统一提示
  }
}
</script>

<template>
  <div id="ask_Index" class="page-wrap">
    <div class="container">
      <div class="flex flex-col gap-20px md:flex-row">
        <!-- 发布表单 -->
        <div class="min-w-0 flex-1 rounded-8px bg-white px-30px py-20px max-md:px-15px">
          <div class="mb-15px border-b border-solid border-surface-5 pb-15px text-20px font-600">
            {{ isEdit ? '编辑问题' : '发布问题' }}
          </div>

          <div class="mb-20px flex flex-col gap-6px md:flex-row md:items-center">
            <span class="w-80px shrink-0 text-right max-md:text-left">提问课程:</span>
            <span class="min-w-0 text-ellipsis-1">{{ courseTitle || '—' }}</span>
          </div>

          <div class="mb-20px flex flex-col gap-6px md:flex-row md:items-start">
            <span
              class="w-80px shrink-0 text-right leading-40px max-md:(w-full text-left leading-24px)"
              >提问章节:</span
            >
            <div class="min-w-0 flex-1">
              <div class="flex flex-col gap-10px md:flex-row">
                <Select
                  v-model="form.chapterId"
                  :options="chapterOptions"
                  option-label="label"
                  option-value="value"
                  :loading="optionsLoading"
                  placeholder="请选择章"
                  class="w-full md:w-260px"
                  @change="onChapterChange"
                />
                <Select
                  v-model="form.sectionId"
                  :options="sectionOptions"
                  option-label="label"
                  option-value="value"
                  :disabled="!form.chapterId"
                  placeholder="请选择小节"
                  class="w-full md:w-260px"
                />
              </div>
              <div class="text-14px leading-50px text-ink-3">
                选择课程，提问将归属于全局课程；选择分类（如1.1）时，笔记归属于分项于分类。
              </div>
            </div>
          </div>

          <div class="mb-20px flex flex-col gap-6px md:flex-row md:items-start">
            <span
              class="w-80px shrink-0 text-right leading-40px max-md:(w-full text-left leading-24px)"
              >问题标题:</span
            >
            <div class="min-w-0 flex-1">
              <InputText v-model="form.title" :maxlength="64" placeholder="请输入" class="w-full" />
              <small class="text-ink-3">{{ form.title.length }}/64</small>
            </div>
          </div>

          <div class="mb-20px flex flex-col gap-6px md:flex-row md:items-start">
            <span
              class="w-80px shrink-0 text-right leading-40px max-md:(w-full text-left leading-24px)"
              >问题描述:</span
            >
            <div class="min-w-0 flex-1">
              <Textarea
                v-model="form.description"
                :rows="11"
                :maxlength="500"
                placeholder="请输入"
                class="w-full"
              />
              <small class="text-ink-3">{{ form.description.length }}/500</small>
            </div>
          </div>

          <div class="fx-sb items-center gap-10px">
            <div class="flex items-center gap-8px">
              <Checkbox v-model="form.anonymity" binary input-id="ask-anonymity" />
              <label for="ask-anonymity" class="cursor-pointer">匿名提问</label>
            </div>

            <div class="w-103px shrink-0">
              <span
                class="bt bt-round text-14px! leading-30px!"
                :class="!isSend ? 'bg-ink-7! cursor-not-allowed!' : ''"
                @click="submitForm"
              >
                发布
              </span>
            </div>
          </div>
        </div>

        <!-- 提问注意事项 -->
        <AskCareful />
      </div>
    </div>
  </div>
</template>
