<script setup lang="ts">
/**
 * 学习页问答模块（迁移自 tj-protal/src/pages/learning/components/Question.vue）
 *
 * 暗色侧栏里的「当前小节问答列表 + 快速提问」。
 *
 * 说明：
 *   - 老项目用 `:onerror` 内联脚本改 item.userIcon，这里改成 `|| 默认头像`；
 *   - 老项目从 dataCache 的 getCurrentPlayData 取小节信息（新 store 没有这个 getter），
 *     统一改成 inject 父页面 provide 的 currentPlayData，拿到的是实时值；
 *   - 提交时补上 courseId（后端 QuestionFormDTO 要求 courseId/chapterId/sectionId 都必填）；
 *   - 列表请求交给 `useRequest`（小节变化用 `refreshDeps` 自动重取），提问是动作类请求，直接调用接口。
 */
import { computed, inject, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useRequest } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'

import { getAskList, postQuestions } from '@/api/classDetails'
import { unwrapData } from '@/api/types'
import anonymityIcon from '@/assets/anonymity.png'
import Empty from '@/components/Empty.vue'
import type { AskRecord } from '@/pages/classDetails/types/courseDetail'
import type { CurrentPlayData } from '@/pages/learning/types/learning'
import { getToast } from '@/utils/primevue-feedback'

const router = useRouter()
const currentPlayData = inject<CurrentPlayData | undefined>('currentPlayData')

/** 提问表单 */
const quest = ref({ title: '', description: '', anonymity: false })
const isSend = computed(
  () => quest.value.title.trim() !== '' && quest.value.description.trim() !== '',
)

/** 当前小节 id：小节变化后要重新拉列表 */
const sectionId = computed<string>(() => String(currentPlayData?.sectionId ?? ''))

/**
 * 当前小节的问答列表。
 * 老项目用 `watch(sectionId, loadQuestions, { immediate: true })` 触发首次与切换小节的拉取，
 * 这里改成「默认自动执行 + refreshDeps 监听小节」；
 * 失败时把 data 清回 undefined，列表走空状态（等价重构前的 `list = []`）。
 */
const askRequest = useRequest(
  () =>
    getAskList({
      // 未选中任何小节时传 0：这是「查不到」的哨兵值，不是业务 id
      courseId: currentPlayData?.courseId ?? 0,
      sectionId: currentPlayData?.sectionId ?? 0,
      isAsc: true,
      pageNo: 1,
      pageSize: 1000,
      onlyMine: false,
    }),
  {
    formatResult: (res) => unwrapData(res),
    refreshDeps: [sectionId],
    onError: () => {
      // 拦截器已统一提示
      askRequest.mutate(() => undefined)
    },
  },
)
const { loading, refresh: refreshQuestions } = askRequest

/** 问答列表；`data` 首屏是 undefined，沿用空数组兜底 */
const list = computed<AskRecord[]>(() => {
  const page = askRequest.data.value
  return Array.isArray(page?.list) ? page.list : []
})

/** 去问答详情（新路径 /ask/askDetails） */
const goDetails = (item: AskRecord): void => {
  router.push({
    path: '/ask/askDetails',
    query: {
      id: String(item.id),
      // 课程 id 可能是雪花号（字符串），String() 原样透传；inject 拿不到时传空串
      detailsId: currentPlayData ? String(currentPlayData.courseId) : '',
    },
  })
}

/**
 * 提问。
 * 动作类请求（成功后清空表单并重取列表），直接调用接口即可；
 * 校验提示放在提交动作之前，不额外加锁，避免「整组件一把锁」把别处的点击一起丢掉。
 */
const submitForm = async (): Promise<void> => {
  if (!isSend.value) {
    getToast()?.add({ severity: 'error', summary: '提示', detail: '请输入标题和描述', life: 3000 })
    return
  }
  try {
    // 入参就是后端 QuestionFormDTO：courseId / chapterId / sectionId 三个都必填，id 原样传
    const res = await postQuestions({
      courseId: currentPlayData?.courseId ?? 0,
      chapterId: currentPlayData?.chapterId ?? 0,
      sectionId: currentPlayData?.sectionId ?? 0,
      title: quest.value.title,
      description: quest.value.description,
      anonymity: quest.value.anonymity,
    })
    if (res?.code === 200) {
      quest.value.title = ''
      quest.value.description = ''
      refreshQuestions()
    }
  } catch {
    // 拦截器已统一提示
  }
}
</script>

<template>
  <div class="mb-20px flex h-full flex-col">
    <div class="min-h-0 flex-1 overflow-y-auto max-md:h-[45vh]">
      <template v-if="loading">
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" />
      </template>

      <template v-else-if="list.length > 0">
        <div v-for="item in list" :key="item.id" class="text-14px leading-40px">
          <div class="flex items-center text-12px leading-20px text-ink-3">
            <img
              :src="item.userIcon || anonymityIcon"
              alt=""
              class="mr-10px h-20px w-20px rounded-full object-cover"
            />
            {{ item.userName || '匿名' }}
          </div>

          <div class="text-dim-1">
            <div class="mt-6px text-14px leading-24px">{{ item.title }}</div>
            <div v-if="item.latestReplyContent" class="font-bt2" @click="goDetails(item)">
              最新【{{ item.latestReplyUser }}】的回答
            </div>
          </div>

          <div class="fx-sb border-b border-solid border-black pb-10px text-ink-3">
            <div>{{ item.createTime }}</div>
            <div class="cursor-pointer text-dim-1" @click="goDetails(item)">
              回答 {{ item.answerTimes ?? 0 }}
            </div>
          </div>
        </div>
      </template>

      <div v-else class="fx-cl-ct h-200px">
        <Empty :type="true" />
      </div>
    </div>

    <!-- 快速提问 -->
    <div class="mt-12px bg-[#292F37] p-15px">
      <InputText
        v-model="quest.title"
        :maxlength="64"
        placeholder="请输入"
        class="mb-10px w-full"
      />
      <Textarea
        v-model="quest.description"
        :rows="4"
        :maxlength="500"
        placeholder="请输入"
        class="w-full"
      />
      <div class="fx-sb mt-12px items-center gap-10px">
        <div class="flex items-center gap-8px">
          <Checkbox v-model="quest.anonymity" binary input-id="learning-ask-anonymity" />
          <label for="learning-ask-anonymity" class="cursor-pointer text-14px">匿名提问</label>
        </div>
        <div class="w-80px shrink-0">
          <span
            class="bt bt-round text-14px! leading-28px!"
            :class="!isSend ? 'bg-ink-7! cursor-not-allowed!' : ''"
            @click="submitForm"
          >
            提问
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
