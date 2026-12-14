<script setup lang="ts">
import { nextTick, ref } from 'vue'
import Rating from 'primevue/rating'
import Textarea from 'primevue/textarea'
import { useRequest } from 'vue-hooks-plus'

import {
  getEvaluationReplies,
  saveEvaluationReply,
  type CourseEvaluationReplyVO,
  type CourseEvaluationVO,
} from '@/api/evaluation'
import { unwrapData, type PageDTO } from '@/api/types'

const props = defineProps<{ evaluation: CourseEvaluationVO }>()
const expanded = ref(false)
const editing = ref(false)
const target = ref<CourseEvaluationReplyVO>()
const editor = ref<HTMLElement>()
const content = ref('')
const page = ref(1)
const saving = ref(false)
const replies = useRequest(() => getEvaluationReplies(props.evaluation.id, page.value), {
  manual: true,
  formatResult: unwrapData<PageDTO<CourseEvaluationReplyVO>>,
})

const toggleReplies = (): void => {
  expanded.value = !expanded.value
  if (expanded.value && !replies.data.value) replies.run()
}

const openReply = (reply?: CourseEvaluationReplyVO): void => {
  target.value = reply
  editing.value = true
  void nextTick(() => editor.value?.querySelector('textarea')?.focus())
}

const cancelReply = (): void => {
  editing.value = false
  content.value = ''
}

const changePage = (next: number): void => {
  page.value = next
  replies.run()
}

const submit = async (): Promise<void> => {
  const value = content.value.trim()
  if (!value || saving.value) return
  saving.value = true
  try {
    const result = await saveEvaluationReply(props.evaluation.id, {
      content: value,
      parentId: target.value?.id,
    })
    if (result.code !== 200) return

    cancelReply()
    expanded.value = true
    changePage(1)
  } catch {
    // 请求拦截器显示错误，保留草稿。
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <article class="evaluation-thread">
    <header class="flex flex-wrap items-center gap-10px text-14px">
      <img
        v-if="evaluation.userIcon"
        :src="evaluation.userIcon"
        alt=""
        class="size-32px rounded-full object-cover"
      />
      <strong>{{ evaluation.anonymous ? '匿名用户' : evaluation.userName || '学员' }}</strong>
      <span class="flex items-center gap-6px text-12px text-ink-3">
        <Rating
          :model-value="evaluation.score"
          readonly
          aria-hidden="true"
          class="evaluation-score"
        />
        <span>{{ evaluation.score }} 星</span>
      </span>
      <span class="ml-auto text-12px text-ink-3">{{ evaluation.createTime }}</span>
    </header>
    <p
      v-if="evaluation.content"
      class="mt-8px whitespace-pre-wrap break-words text-14px leading-24px"
    >
      {{ evaluation.content }}
    </p>

    <div class="mt-10px flex gap-14px text-14px">
      <button type="button" class="font-bt border-none bg-transparent" @click="openReply()">
        回复评价
      </button>
      <button
        type="button"
        class="font-bt border-none bg-transparent"
        :aria-expanded="expanded"
        @click="toggleReplies"
      >
        {{ expanded ? '收起回复' : '查看回复' }}
      </button>
    </div>

    <div v-if="expanded" class="mt-10px space-y-10px rounded-8px bg-surface-5 p-12px text-14px">
      <p v-if="replies.loading.value && !replies.data.value" role="status" class="text-ink-3">
        正在加载回复…
      </p>
      <button
        v-else-if="replies.error.value"
        type="button"
        class="border-none bg-transparent font-bt"
        @click="replies.run()"
      >
        重新加载回复
      </button>
      <ul v-else-if="replies.data.value?.list?.length" class="grid gap-12px">
        <li v-for="reply in replies.data.value.list" :key="reply.id">
          <div class="flex flex-wrap gap-x-8px">
            <strong>{{ reply.userName }}</strong>
            <span v-if="reply.replyToName" class="text-ink-3">回复 {{ reply.replyToName }}</span>
            <span class="ml-auto text-12px text-ink-3">{{ reply.createTime }}</span>
          </div>
          <p class="my-4px whitespace-pre-wrap break-words leading-22px">{{ reply.content }}</p>
          <button
            type="button"
            class="font-bt border-none bg-transparent"
            @click="openReply(reply)"
          >
            回复
          </button>
        </li>
      </ul>
      <p v-else-if="replies.data.value" class="text-ink-3">暂无回复</p>
      <nav
        v-if="(replies.data.value?.pages ?? 0) > 1"
        aria-label="回复分页"
        class="flex items-center gap-14px"
      >
        <button
          type="button"
          class="font-bt border-none bg-transparent"
          :disabled="page <= 1 || replies.loading.value"
          @click="changePage(page - 1)"
        >
          上一页
        </button>
        <span>{{ page }} / {{ replies.data.value?.pages }}</span>
        <button
          type="button"
          class="font-bt border-none bg-transparent"
          :disabled="page >= (replies.data.value?.pages ?? 0) || replies.loading.value"
          @click="changePage(page + 1)"
        >
          下一页
        </button>
      </nav>
    </div>

    <form
      v-if="editing"
      ref="editor"
      class="reply-editor mt-12px grid min-w-0 gap-10px rounded-8px bg-surface-5 p-12px"
      @submit.prevent="submit"
    >
      <label class="grid min-w-0 gap-6px text-14px font-500">
        {{ target ? '回复 ' + target.userName : '回复这条评价' }}
        <Textarea
          v-model="content"
          auto-resize
          rows="2"
          maxlength="512"
          class="evaluation-reply-textarea w-full"
          placeholder="写下你的回复"
          :disabled="saving"
        />
      </label>
      <div class="flex flex-wrap items-center justify-end gap-8px">
        <span class="mr-auto text-12px text-ink-3">{{ content.length }} / 512</span>
        <button
          type="button"
          class="reply-action bt-grey w-auto! rounded-8px border-none px-14px! text-14px!"
          :disabled="saving"
          @click="cancelReply"
        >
          取消
        </button>
        <button
          type="submit"
          class="reply-action bt-red rounded-8px border-none px-16px text-14px font-600 disabled:(cursor-not-allowed opacity-60)"
          :disabled="!content.trim() || saving"
        >
          发送回复
        </button>
      </div>
    </form>
  </article>
</template>

<style scoped lang="scss">
.evaluation-thread + .evaluation-thread {
  border-top: 1px solid var(--color-background2);
  padding-top: 18px;
}

.evaluation-score {
  --p-rating-gap: 0.2rem;
  --p-rating-icon-size: 0.9rem;
  --p-rating-icon-active-color: #b86a15;
}

.reply-editor {
  grid-template-columns: minmax(0, 1fr);
}

.evaluation-reply-textarea {
  min-width: 0;
  max-width: 100%;
  min-height: 5rem;
  max-height: 10rem;
  resize: none;
  overflow-y: auto;
  line-height: 1.6;
}

.reply-action {
  min-height: 44px;
}
</style>
